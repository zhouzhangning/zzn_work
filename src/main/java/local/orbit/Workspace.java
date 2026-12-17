package local.orbit;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.time.DateTimeException;
import java.util.HashSet;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** Both manual imports and the app use the v2 portable JSON format. */
final class Workspace {
    static final String EMPTY = "{\"version\":2,\"projects\":[],\"requests\":[]}";
    static final int LIMIT = 16 * 1024 * 1024;
    private static void check(boolean ok) {
        if (!ok) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Invalid workspace");
    }
    private static String field(JsonNode v, String key) {
        check(v.path(key).isTextual());
        return v.path(key).textValue();
    }
    private static int range(JsonNode v, String key, int max) {
        JsonNode n=v.path(key);
        check(n.isInt() && n.asInt() >= 0 && n.asInt() <= max);
        return n.asInt();
    }
    private static String day(JsonNode v, String key, boolean required) {
        String d=field(v,key);
        if (!required && d.isEmpty()) return d;
        check(d.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"));
        try { LocalDate.parse(d); } catch (DateTimeException ex) { check(false); }
        return d;
    }
    private static void identify(JsonNode node, Set<String> ids) {
        String id=field(node,"id");
        check(id.matches("[a-z0-9]{1,60}") && ids.add(id) && !field(node,"name").isBlank());
    }
    static void validate(JsonNode root) {
        check(root!=null && range(root,"version",2)==2);
        check(root.path("projects").isArray() && root.path("requests").isArray());
        Set<String> ids=new HashSet<>();
        for (JsonNode p:root.path("projects")) {
            identify(p,ids);
            range(p,"c",6);
            for (String f:new String[]{"goal","links"}) field(p,f);
            if (p.has("owner")) field(p,"owner");
            JsonNode logs=p.path("logs");
            check(logs.isArray() && !logs.isEmpty());
            String prev="";
            for(JsonNode l:logs) {
                String date=day(l,"d",true);
                check(prev.compareTo(date)<=0);
                prev=date;
                range(l,"s",3);
                for(String f:new String[]{"t","next","node","proof"}) field(l,f);
                day(l,"start",false);
                day(l,"due",false);
            }
        }
        Set<String> projects=Set.copyOf(ids);
        for (JsonNode r:root.path("requests")) {
            identify(r,ids);
            field(r,"source"); field(r,"notes"); day(r,"d",true);
            String target=field(r,"project");
            check(target.isEmpty()||projects.contains(target));
            range(r,"priority",2);
            check(range(r,"state",2)!=1 || !target.isEmpty());
        }
    }
}
