package local.orbit;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.nio.file.*;
import java.sql.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.system.ApplicationHome;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
final class WorkspaceStore {
    record State(long revision, JsonNode workspace, boolean backedUp) {}
    record Snapshot(String file,long size) {}
    private static final Logger LOG=LoggerFactory.getLogger(WorkspaceStore.class);
    private static final Pattern SNAP=Pattern.compile("orbit-[0-9]{8}-[0-9]{6}-[0-9]{3}-r[0-9]+\\.json");
    private static final DateTimeFormatter STAMP=DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss-SSS");
    private final Connection sql;
    private final ObjectMapper json;
    private final Path backups;
    final Path home;
    private final boolean library;
    private WorkspaceStore tools;
    private boolean backedUp=true;

    @Autowired
    WorkspaceStore(ObjectMapper json, @Value("${orbit.home:}") String folder) throws Exception {
        this(json,(folder.isBlank()?new ApplicationHome(Orbit.class).getDir().toPath():Path.of(folder)).toAbsolutePath().normalize(),false);
    }

    // Separate files, revision counters and snapshot retention. Never migrate the v2 payload.
    synchronized WorkspaceStore library() throws Exception {
        if (library) throw new IllegalStateException();
        if (tools == null) tools = new WorkspaceStore(json,home,true);
        return tools;
    }

    private WorkspaceStore(ObjectMapper json, Path home, boolean library) throws Exception {
        this.json=json;
        this.home=home;
        this.library=library;
        if(home.toString().contains(";")) throw new IllegalArgumentException("Invalid application path");
        Path data=Files.createDirectories(home.resolve("data"));
        backups=Files.createDirectories(home.resolve(library?"backups/library":"backups"));
        sql=DriverManager.getConnection("jdbc:h2:file:"+data.resolve(library?"library":"orbit").toString().replace('\\','/')+
            ";WRITE_DELAY=0;DB_CLOSE_ON_EXIT=FALSE","sa","");
        try { initialize(); }
        catch (Exception ex) { sql.close(); throw ex; }
    }
    private void initialize() throws Exception {
        try (Statement st=sql.createStatement()) {
            st.execute("CREATE TABLE IF NOT EXISTS workspace (id INT PRIMARY KEY, revision BIGINT NOT NULL, payload CLOB NOT NULL)");
        }
        try (PreparedStatement init=sql.prepareStatement("INSERT INTO workspace SELECT 1,0,? WHERE NOT EXISTS(SELECT id FROM workspace WHERE id=1)")) {
            init.setString(1,library?ToolLibrary.EMPTY:Workspace.EMPTY); init.executeUpdate();
        }
        State state=read();
        validate(state.workspace());
        if(state.revision()>0) ensureSnapshot(state);
    }
    private void validate(JsonNode doc) {
        if(library) ToolLibrary.validate(doc);
        else Workspace.validate(doc);
    }

    synchronized State read() throws SQLException,IOException {
        try(Statement st=sql.createStatement(); ResultSet row=st.executeQuery("SELECT revision,payload FROM workspace WHERE id=1")) {
            if(!row.next())throw new SQLException("Missing workspace");
            return new State(row.getLong(1),json.readTree(row.getString(2)),backedUp);
        }
    }

    // Single-writer local product. Atomic compare-and-set rejects a stale tab.
    synchronized State save(long revision,JsonNode doc,boolean restoring) throws SQLException,IOException {
        validate(doc);
        String value=json.writeValueAsString(doc);
        if(value.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>Workspace.LIMIT)
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
        State old=read();
        if(revision!=old.revision()) throw new ResponseStatusException(HttpStatus.CONFLICT);
        if(restoring || !backedUp) snapshot(old);
        try(PreparedStatement up=sql.prepareStatement("UPDATE workspace SET revision=revision+1,payload=? WHERE id=1 AND revision=?")) {
            up.setString(1,value);up.setLong(2,revision);
            if(up.executeUpdate()!=1)throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        backedUp=false;
        State saved=new State(revision+1,doc,false);
        ensureSnapshot(saved);
        return new State(saved.revision(),doc,backedUp);
    }

    private void ensureSnapshot(State s){
        try {
            List<Snapshot> files=list();
            if(files.isEmpty()||!files.get(0).file().endsWith("-r"+s.revision()+".json"))snapshot(s);
            backedUp=true;
            prune();
        } catch(IOException ex){LOG.warn("Check the local backup directory",ex);}
    }

    private void snapshot(State s) throws IOException {
        String name="orbit-"+LocalDateTime.now().format(STAMP)+"-r"+s.revision()+".json";
        Path file=backups.resolve(name);
        Path tmp=Files.createTempFile(backups,"pending-",".tmp");
        try {
            Files.write(tmp,json.writeValueAsBytes(s.workspace()),StandardOpenOption.TRUNCATE_EXISTING,StandardOpenOption.SYNC);
            try{Files.move(tmp,file,StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);}
            catch(AtomicMoveNotSupportedException ex){Files.move(tmp,file,StandardCopyOption.REPLACE_EXISTING);}
        } finally {Files.deleteIfExists(tmp);}
    }
    private void prune() throws IOException {
        // Keep 30 latest changes and the latest state on each of the last 30 active dates.
        Set<String> days=new HashSet<>();
        int i=0;
        for(Snapshot s:list()){
            boolean keepDay=days.add(s.file().substring(6,14)) && days.size()<=30;
            if(i++>=30 && !keepDay)Files.deleteIfExists(backups.resolve(s.file()));
        }
    }
    synchronized List<Snapshot> list() throws IOException {
        List<Snapshot> result=new ArrayList<>();
        try(DirectoryStream<Path> stream=Files.newDirectoryStream(backups)) {
            for(Path f:stream){
                String name=f.getFileName().toString();
                if(SNAP.matcher(name).matches()&&Files.isRegularFile(f,LinkOption.NOFOLLOW_LINKS)) result.add(new Snapshot(name,Files.size(f)));
            }
        }
        result.sort(Comparator.comparing(Snapshot::file).reversed());
        return result;
    }
    synchronized State restore(String name,long revision) throws IOException,SQLException {
        if(name==null||!SNAP.matcher(name).matches()||!Files.isRegularFile(backups.resolve(name),LinkOption.NOFOLLOW_LINKS))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        Path file=backups.resolve(name);
        if(Files.size(file)>Workspace.LIMIT)throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
        JsonNode doc=json.readTree(Files.readAllBytes(file));
        return save(revision,doc,true);
    }
    @PreDestroy synchronized void close() throws SQLException {
        try { if(tools!=null)tools.close(); }
        finally { sql.close(); }
    }
}
