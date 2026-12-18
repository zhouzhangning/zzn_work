package local.orbit;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDate;
import java.time.DateTimeException;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** Validate library snapshots on every write, restore and open. Project IDs can
 * refer to a project missing after an independent workspace restore. */
final class ToolLibrary {
    static final String EMPTY = "{\"format\":\"orbit-tools-1\",\"tools\":[],\"deliveries\":[],\"activity\":[]}";
    private record Use(String tool,String project,int status) {}

    private static void check(boolean valid) {
        if (!valid) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,"Invalid library");
    }
    private static String text(JsonNode obj,String key) {
        JsonNode value=obj.path(key);
        check(value.isTextual());
        return value.asText();
    }
    private static String required(JsonNode obj,String key) {
        String value=text(obj,key);
        check(!value.isBlank());
        return value;
    }
    private static String id(String value) {
        check(value.matches("[a-z0-9]{1,60}"));
        return value;
    }
    private static void date(JsonNode obj,String key) {
        String value=text(obj,key);
        check(value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"));
        try { LocalDate.parse(value); } catch(DateTimeException ex) { check(false); }
    }
    private static int index(JsonNode obj,String key,int max) {
        JsonNode value=obj.path(key);
        check(value.isInt() && value.asInt()>=0 && value.asInt()<=max);
        return value.asInt();
    }
    private static JsonNode array(JsonNode obj,String key) {
        JsonNode value=obj.path(key);
        check(value.isArray());
        return value;
    }
    static void validate(JsonNode root) {
        check(root!=null && "orbit-tools-1".equals(text(root,"format")));
        Map<String,Map<String,Integer>> versions=new HashMap<>();
        Set<String> sources=new HashSet<>();
        for(JsonNode t:array(root,"tools")) {
            String tool=id(text(t,"id"));
            Map<String,Integer> releases=new HashMap<>();
            check(versions.put(tool,releases)==null);
            required(t,"name");
            required(t,"desc");
            index(t,"type",4);
            index(t,"kind",5);
            check(t.path("fav").isBoolean());
            date(t,"day");
            for(String field:List.of("cmd","doc","next","path","repo")) text(t,field);
            String slug=text(t,"slug");
            check(slug.isEmpty() || (!slug.isBlank() && sources.add(slug)));
            check(array(t,"io").size()==2);
            for(String key:List.of("io","stack")) for(JsonNode v:array(t,key)) check(v.isTextual());
            Set<String> links=new HashSet<>();
            for(JsonNode v:array(t,"links")) check(v.isTextual() && links.add(id(v.asText())));
            for(JsonNode r:array(t,"releases")) {
                String version=text(r,"v");
                check(version.matches("[a-zA-Z0-9][a-zA-Z0-9.+_-]{0,42}"));
                int state=index(r,"state",1);
                check(releases.put(version,state)==null);
                date(r,"date");
                required(r,"why");
                text(r,"hash");
                text(r,"pack");
                String proof=text(r,"proof");
                check(state==0 || !proof.isBlank());
            }
            String best=text(t,"version");
            check(best.isEmpty() || releases.getOrDefault(best,-1)==1);
        }
        Set<Use> uses=new HashSet<>();
        for(JsonNode d:array(root,"deliveries")) {
            String tool=text(d,"id"),project=id(text(d,"pr"));
            check(versions.containsKey(tool) && versions.get(tool).getOrDefault(text(d,"v"),-1)==1);
            date(d,"d");
            required(d,"who");
            required(d,"result");
            int status=index(d,"status",3);
            String proof=text(d,"proof");
            check(status==0 || !proof.isBlank());
            // One pending and one accepted version may coexist until acceptance.
            check(status>=2 || uses.add(new Use(tool,project,status)));
        }
        for(JsonNode a:array(root,"activity")) {
            String tool=text(a,"id"), project=text(a,"pr"), version=text(a,"v");
            if(!project.isEmpty()) id(project);
            check(versions.containsKey(tool) && (version.isEmpty() || versions.get(tool).containsKey(version)));
            check(a.path("weekly").isBoolean());
            date(a,"d");
            required(a,"body");
            check(Set.of("note","release","verify","delivery","accept","return").contains(text(a,"key")));
        }
    }
}
