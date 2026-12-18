package local.orbit;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;

import java.util.*;

import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.server.ResponseStatusException;

@Component
class LoopbackFilter extends OncePerRequestFilter {
    @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)
            throws IOException,ServletException {
        String host="127.0.0.1:"+req.getLocalPort();
        String origin=req.getHeader("Origin");
        boolean api=req.getRequestURI().startsWith("/api/");
        boolean trusted=host.equals(req.getHeader("Host")) &&
            (origin==null || origin.equals("http://"+host)) &&
            (!api||"personal-v1".equals(req.getHeader("X-Orbit")));
        res.setHeader("X-Frame-Options","DENY");
        res.setHeader("X-Content-Type-Options","nosniff");
        res.setHeader("Referrer-Policy","no-referrer");
        res.setHeader("Cache-Control","no-store");
        if(!trusted) {res.setStatus(403);return;}
        chain.doFilter(req,res);
    }
}

@RestController
@RequestMapping("/api")
class LocalApi {
    private final WorkspaceStore store;
    private final ObjectMapper json;
    private final ConfigurableApplicationContext context;

    LocalApi(WorkspaceStore store,ObjectMapper json,ConfigurableApplicationContext context) {
        this.store=store; this.json=json; this.context=context;
    }
    @GetMapping("/health")
    Map<String,Object> health() {
        return Map.of("app","orbit-personal","version","1.1.0","pid",ProcessHandle.current().pid(),
                      "home",store.home.toString());
    }
    @GetMapping("/workspace")
    WorkspaceStore.State read() throws Exception {return store.read();}

    @PutMapping(value="/workspace",consumes="application/json")
    WorkspaceStore.State save(@RequestHeader("X-Revision") long revision,HttpServletRequest req) throws Exception {
        return store.save(revision,document(req),false);
    }

    private JsonNode document(HttpServletRequest req) throws IOException {
        byte[] bytes=req.getInputStream().readNBytes(Workspace.LIMIT+1);
        if(bytes.length>Workspace.LIMIT)throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
        JsonNode data;
        try { data=json.readTree(bytes); }
        catch (IOException e){throw new ResponseStatusException(HttpStatus.BAD_REQUEST);}
        return data;
    }

    @GetMapping("/library")
    WorkspaceStore.State library() throws Exception { return store.library().read(); }

    @PutMapping(value="/library",consumes="application/json")
    WorkspaceStore.State saveLibrary(@RequestHeader("X-Revision") long revision,HttpServletRequest req) throws Exception {
        return store.library().save(revision,document(req),false);
    }

    @GetMapping("/library/backups")
    List<WorkspaceStore.Snapshot> libraryBackups() throws Exception { return store.library().list(); }

    @PostMapping("/library/restore")
    WorkspaceStore.State restoreLibrary(@RequestHeader("X-Revision") long revision,@RequestParam String file) throws Exception {
        return store.library().restore(file,revision);
    }
    @GetMapping("/backups")
    List<WorkspaceStore.Snapshot> backups() throws Exception {return store.list();}

    @PostMapping("/restore")
    WorkspaceStore.State restore(@RequestHeader("X-Revision") long revision,@RequestParam String file) throws Exception {
        return store.restore(file,revision);
    }

    @PostMapping("/stop")
    Map<String,Boolean> stop(@RequestHeader("X-Orbit-Pid") long pid) {
        if(pid!=ProcessHandle.current().pid())throw new ResponseStatusException(HttpStatus.CONFLICT);
        Thread exit=new Thread(()->{
            try {Thread.sleep(350);} catch(InterruptedException ex) {Thread.currentThread().interrupt();}
            context.close();
        },"orbit-shutdown");
        exit.setDaemon(false);exit.start();
        return Map.of("stopping",true);
    }
}
