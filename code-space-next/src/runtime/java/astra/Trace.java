package astra;

import java.io.*;
import java.lang.reflect.*;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import javax.tools.*;

/** Runtime probes and an in-memory Java compiler. No student files are persisted. */
public final class Trace {
    private static final class Call {
        final String id, name, kind;
        final LinkedHashMap<String, Variable> variables = new LinkedHashMap<>();
        Throwable failure;
        Call(String name, String id, String kind) { this.name=name; this.id=id; this.kind=kind; }
    }
    private static final class Variable {
        final String name, type;
        final Object value;
        Variable(String name, String type, Object value) { this.name=name; this.type=type; this.value=value; }
    }
    private static final class Limit extends RuntimeException { Limit(String message) { super(message); } }
    private static final class Output extends ByteArrayOutputStream {
        public synchronized void write(int b) { if (count>=32000) throw new Limit("输出达到 32000 字节上限。"); super.write(b); }
        public synchronized void write(byte[] b,int off,int len) { if (count+len>32000) throw new Limit("输出达到 32000 字节上限。"); super.write(b,off,len); }
        String text() { return new String(toByteArray(), StandardCharsets.UTF_8); }
    }
    private static List<Call> calls;
    private static Set<Class<?>> observedClasses;
    private static List<String> frames;
    private static IdentityHashMap<Object,String> identities;
    private static Output output;
    private static Output errors;
    private static String[] lines;
    private static int limit, serial, currentLine;
    private static boolean aborted;
    private static boolean streaming;
    private static String lastScopes, lastMemory;
    public static native void push(String frame);

    public static void enter(String name, int line, Class<?> owner) { if(owner!=null)observedClasses.add(owner);calls.add(new Call(name,"java-"+(++serial),"function"));currentLine=line; }
    public static void leave(int line) {
        if (!aborted && frames.size()<limit && !calls.isEmpty() && calls.get(calls.size()-1).failure==null) frame(line,"after","return");
        if (!calls.isEmpty()) calls.remove(calls.size()-1);
    }
    public static void unwind(Throwable failure){
        if(calls.isEmpty())return;calls.get(calls.size()-1).failure=failure;
        if(!aborted&&frames.size()<limit)frame(currentLine,"after","exception");
    }
    public static void hit(int line, String phase, String kind, String[] names, String[] types, Object[] values) {
        if (calls.isEmpty()) return;
        Call call=calls.get(calls.size()-1); call.variables.clear();
        for(int i=0;i<names.length;i++) call.variables.put(names[i],new Variable(names[i],types[i],values[i]));
        frame(line,phase,kind);
    }
    public static boolean condition(int line, boolean result, String[] names, String[] types, Object[] values) {
        hit(line,"after","condition",names,types,values);
        return result;
    }
    private static void frame(int line, String phase, String kind) {
        if(frames.size()>=limit) {aborted=true;throw new Limit("达到 "+limit+" 个可视化步骤上限，请缩小输入或检查循环条件。");}
        currentLine=Math.max(1,Math.min(lines.length,line));
        String scopes=scopes(), memory=new ObjectGraph().snapshot();
        if(!calls.isEmpty()){lastScopes=scopes;lastMemory=memory;}
        if(calls.isEmpty() && phase.equals("end")){scopes=lastScopes;memory=lastMemory;}
        Throwable failure=calls.isEmpty()?null:calls.get(calls.size()-1).failure;
        if(failure==null&&kind.equals("exception")&&!calls.isEmpty())for(Variable variable:calls.get(calls.size()-1).variables.values())if(variable.value instanceof Throwable){failure=(Throwable)variable.value;break;}
        String exception=failure==null?"":",\"exception\":{\"type\":"+quote(failure.getClass().getTypeName())+",\"message\":"+quote(message(failure))+"}";
        String record="{\"id\":"+frames.size()+",\"line\":"+currentLine+",\"column\":0,\"phase\":"+quote(phase)+",\"kind\":"+quote(kind)+",\"source\":"+quote(lines[currentLine-1].trim())+",\"scopes\":"+scopes+",\"memory\":"+memory+exception+",\"stdout\":"+quote(output.text())+",\"stderr\":"+quote(errors.text())+"}";
        frames.add(record);if(streaming)push(record);
    }
    private static String scopes() {
        List<String> result=new ArrayList<>();
        List<Call> visible=new ArrayList<>();
        for(Class<?> owner:observedClasses){
            Call globals=new Call(owner.getSimpleName()+" · 静态字段","java-static-"+owner.getName(),"global");
            for(Field field:owner.getDeclaredFields()){
                if(!Modifier.isStatic(field.getModifiers())||field.isSynthetic())continue;
                Object v;try{field.setAccessible(true);v=field.get(null);}catch(ReflectiveOperationException|RuntimeException unavailable){v="不可读取";}
                globals.variables.put(field.getName(),new Variable(field.getName(),field.getType().getTypeName(),v));
            }
            if(!globals.variables.isEmpty())visible.add(globals);
        }
        visible.addAll(calls);
        for(Call call:visible) {
            List<String> vars=new ArrayList<>();
            for(Variable v:call.variables.values()) {
                Object value=v.value;
                boolean reference=isReference(v.type,value);
                String identity="";
                if(reference)identity=",\"objectId\":"+quote(identity(value));
                vars.add("{\"name\":"+quote(v.name)+",\"type\":"+quote(v.type.isEmpty()?(value==null?"Object":value.getClass().getTypeName()):v.type)+",\"value\":"+value(value,0,new IdentityHashMap<>())+(reference?",\"runtimeType\":"+quote(value.getClass().getTypeName()):"")+identity+"}");
            }
            result.add("{\"id\":"+quote(call.id)+",\"name\":"+quote(call.name)+",\"kind\":"+quote(call.kind)+",\"variables\":["+String.join(",",vars)+"]}");
        }
        return "["+String.join(",",result)+"]";
    }
    private static String value(Object v,int depth,IdentityHashMap<Object,Boolean> seen) {
        if(v==null)return "null";
        if(v instanceof Boolean)return v.toString();
        if(v instanceof Number && v.getClass().getClassLoader()==null){String n=v.toString();if(v instanceof Long && (((Long)v)>9007199254740991L||((Long)v)<-9007199254740991L))return quote(n);if(v instanceof java.math.BigInteger || v instanceof java.math.BigDecimal)return quote(n);return n.equals("NaN")||n.contains("Infinity")?quote(n):n;}
        if(v instanceof String || v instanceof Character)return quote(v.toString());
        if(v instanceof Enum<?>)return quote(((Enum<?>)v).name());
        if(depth>4)return quote("…");
        if(seen.put(v,true)!=null)return quote("↩ 循环引用");
        List<String> parts=new ArrayList<>();
        if(v.getClass().isArray()){for(int i=0;i<Math.min(Array.getLength(v),40);i++)parts.add(value(Array.get(v,i),depth+1,new IdentityHashMap<>(seen)));return "["+String.join(",",parts)+"]";}
        if(safeCollection(v)){int n=0;for(Object item:(Collection<?>)v){if(n++>=40)break;parts.add(value(item,depth+1,new IdentityHashMap<>(seen)));}return "["+String.join(",",parts)+"]";}
        if(safeMap(v)){int n=0;for(Map.Entry<?,?> e:((Map<?,?>)v).entrySet()){if(n++>=30)break;parts.add("["+value(e.getKey(),depth+1,new IdentityHashMap<>(seen))+","+value(e.getValue(),depth+1,new IdentityHashMap<>(seen))+"]");}return "["+String.join(",",parts)+"]";}
        if(v.getClass().getName().startsWith("java."))return quote("<"+v.getClass().getTypeName()+">");
        for(Field f:instanceFields(v.getClass())) {
            if(Modifier.isStatic(f.getModifiers())||f.isSynthetic()||parts.size()>=30)continue;
            try{f.setAccessible(true);parts.add(quote(f.getName())+":"+value(f.get(v),depth+1,new IdentityHashMap<>(seen)));}catch(ReflectiveOperationException|RuntimeException ignored){parts.add(quote(f.getName())+":"+quote("不可读取"));}
        }
        return "{"+String.join(",",parts)+"}";
    }
    private static List<Field> instanceFields(Class<?> type){List<Field> fields=new ArrayList<>();for(Class<?> cls=type;cls!=null&&!cls.getName().startsWith("java.");cls=cls.getSuperclass())fields.addAll(Arrays.asList(cls.getDeclaredFields()));return fields;}
    private static boolean isReference(String type,Object v){return v!=null&&!Arrays.asList("boolean","byte","short","int","long","float","double","char").contains(type)&&!(type.isEmpty()&&(v instanceof Number||v instanceof Boolean||v instanceof Character));}
    private static String identity(Object v){String id=identities.get(v);if(id==null){id="java-object-"+(identities.size()+1);identities.put(v,id);}return id;}
    private static String message(Throwable failure){return failure.getClass().getClassLoader()==null||failure instanceof Limit?String.valueOf(failure.getMessage()):"用户异常（未调用自定义消息访问器）";}
    private static boolean safeCollection(Object v){Class<?> c=v.getClass();return c==ArrayList.class||c==LinkedList.class||c==HashSet.class||c==LinkedHashSet.class||c==TreeSet.class||c.getName().startsWith("java.util.ImmutableCollections$List")||c.getName().startsWith("java.util.ImmutableCollections$Set");}
    private static boolean safeMap(Object v){Class<?> c=v.getClass();return c==HashMap.class||c==LinkedHashMap.class||c==TreeMap.class||c.getName().startsWith("java.util.ImmutableCollections$Map");}

    /** Read stored fields directly; never invoke a student's getter or iterator. */
    private static final class ObjectGraph {
        final List<String> nodes=new ArrayList<>(),links=new ArrayList<>();
        final Set<String> visited=new HashSet<>();
        String snapshot(){
            for(Call call:calls)for(Variable variable:call.variables.values())
                if(isReference(variable.type,variable.value))visit(variable.value,0);
            for(Class<?> cls:observedClasses)visitClass(cls,0);
            return "{\"nodes\":["+String.join(",",nodes)+"],\"links\":["+String.join(",",links)+"],\"note\":"+quote("对象身份与字段来自当前 JVM 实例；类关系来自实际类型。最多展开 60 个节点、4 层关系，标准库内部原子执行，不把对象编号当作物理地址。")+"}";
        }
        void link(String from,String field,String to,String relation){links.add("{\"from\":"+quote(from)+",\"field\":"+quote(field)+",\"to\":"+quote(to)+",\"relation\":"+quote(relation)+"}");}
        String field(String owner,String name,String type,Object v,int depth){
            String ref=isReference(type,v)?visit(v,depth+1):null;
            if(ref!=null)link(owner,name,ref,"reference");
            return "{\"name\":"+quote(name)+",\"type\":"+quote(type)+",\"value\":"+value(v,0,new IdentityHashMap<>())+(ref==null?"":",\"ref\":"+quote(ref))+"}";
        }
        String visit(Object v,int depth){
            if(v==null)return null;
            String id=identity(v);if(visited.contains(id))return id;
            if(depth>4||visited.size()>=60)return null;
            visited.add(id);Class<?> cls=v.getClass();List<String> fields=new ArrayList<>();
            if(cls.isArray()){
                Class<?> component=cls.getComponentType();
                for(int i=0;i<Math.min(Array.getLength(v),24);i++)fields.add(field(id,"["+i+"]",component.getTypeName(),Array.get(v,i),depth));
            }else if(safeCollection(v)){
                int i=0;for(Object item:(Collection<?>)v){if(i>=24)break;fields.add(field(id,"["+(i++)+"]",item==null?"Object":item.getClass().getTypeName(),item,depth));}
            }else if(safeMap(v)){
                int i=0;for(Map.Entry<?,?> entry:((Map<?,?>)v).entrySet()){
                    if(i>=12)break;
                    fields.add(field(id,"entry["+i+"].key","Object",entry.getKey(),depth));
                    fields.add(field(id,"entry["+i+"].value","Object",entry.getValue(),depth));i++;
                }
            }else if(v instanceof String||v instanceof Number||v instanceof Boolean||v instanceof Character||v instanceof Enum<?>){
                if(cls.getClassLoader()==null||v instanceof Enum<?>)fields.add("{\"name\":\"值\",\"value\":"+value(v,0,new IdentityHashMap<>())+"}");
                else storedFields(id,v,cls,depth,fields);
            }else if(!cls.getName().startsWith("java."))storedFields(id,v,cls,depth,fields);
            else fields.add("{\"name\":\"内部状态\",\"value\":\"标准库对象，未调用访问器展开\"}");
            String classId=visitClass(cls,depth+1);if(classId!=null)link(id,"类型",classId,"instance-of");
            nodes.add("{\"id\":"+quote(id)+",\"label\":"+quote(cls.getSimpleName())+",\"type\":"+quote(cls.getTypeName())+",\"storage\":"+quote(cls.isArray()||safeCollection(v)?"array":"object")+",\"status\":\"live\",\"fields\":["+String.join(",",fields)+"]}");
            return id;
        }
        void storedFields(String id,Object object,Class<?> cls,int depth,List<String> fields){
            for(Field f:instanceFields(cls)){
                if(Modifier.isStatic(f.getModifiers())||f.isSynthetic()||fields.size()>=24)continue;
                String name=f.getName();
                try{f.setAccessible(true);fields.add(field(id,name,f.getType().getTypeName(),f.get(object),depth));}
                catch(ReflectiveOperationException|RuntimeException unavailable){fields.add("{\"name\":"+quote(name)+",\"value\":\"不可读取\"}");}
            }
        }
        String visitClass(Class<?> cls,int depth){
            if(cls==null||cls.isArray()||cls.getClassLoader()==null)return null;
            String id="java-class-"+cls.getName();if(visited.contains(id))return id;
            if(depth>4||visited.size()>=60)return null;visited.add(id);List<String> fields=new ArrayList<>();
            if(observedClasses.contains(cls))for(Field f:cls.getDeclaredFields()){
                if(!Modifier.isStatic(f.getModifiers())||f.isSynthetic()||fields.size()>=24)continue;
                try{f.setAccessible(true);fields.add(field(id,f.getName(),f.getType().getTypeName(),f.get(null),depth));}
                catch(ReflectiveOperationException|RuntimeException unavailable){fields.add("{\"name\":"+quote(f.getName())+",\"value\":\"不可读取\"}");}
            }
            String parent=visitClass(cls.getSuperclass(),depth+1);if(parent!=null)link(id,"extends",parent,"inherits");
            for(Class<?> implemented:cls.getInterfaces()){String target=visitClass(implemented,depth+1);if(target!=null)link(id,"implements",target,"inherits");}
            nodes.add("{\"id\":"+quote(id)+",\"label\":"+quote((cls.isInterface()?"接口 ":"类 ")+cls.getSimpleName())+",\"type\":"+quote(cls.getTypeName())+",\"storage\":\"class\",\"status\":\"live\",\"fields\":["+String.join(",",fields)+"]}");return id;
        }
    }
    private static String quote(String text) {
        StringBuilder out=new StringBuilder("\"");
        int count=Math.min(text.length(),32000);
        for(int i=0;i<count;i++){char c=text.charAt(i);switch(c){case '"':out.append("\\\"");break;case '\\':out.append("\\\\");break;case '\n':out.append("\\n");break;case '\r':out.append("\\r");break;case '\t':out.append("\\t");break;default:if(c<32)out.append(String.format("\\u%04x",(int)c));else out.append(c);}}
        return out.append('"').toString();
    }
    private static final class Source extends SimpleJavaFileObject {
        final String code;
        Source(String name,String code){super(URI.create("string:///"+name.replace('.','/')+Kind.SOURCE.extension),Kind.SOURCE);this.code=code;}
        public CharSequence getCharContent(boolean ignore){return code;}
    }
    private static final class Bytecode extends SimpleJavaFileObject {
        final ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        Bytecode(String name,Kind kind){super(URI.create("memory:///"+name.replace('.','/')+kind.extension),kind);}
        public OutputStream openOutputStream(){return bytes;}
    }
    public static String run(String className,String prepared,String original,String input,int maxFrames,String classPath,boolean stream) {
        long start=System.nanoTime();
        calls=new ArrayList<>();observedClasses=new LinkedHashSet<>();frames=new ArrayList<>();identities=new IdentityHashMap<>();output=new Output();errors=new Output();lines=original.split("\n",-1);limit=Math.min(2500,Math.max(10,maxFrames));serial=0;currentLine=1;aborted=false;lastScopes="[]";lastMemory="{\"nodes\":[],\"links\":[],\"note\":\"\"}";streaming=stream;
        String error=null;
        InputStream oldIn=System.in;PrintStream oldOut=System.out,oldErr=System.err;
        try {
            JavaCompiler compiler=ToolProvider.getSystemJavaCompiler();
            if(compiler==null)throw new IllegalStateException("当前浏览器 Java 运行组件没有提供编译器。");
            DiagnosticCollector<JavaFileObject> diagnostics=new DiagnosticCollector<>();
            Map<String,Bytecode> bytecode=new HashMap<>();
            try(StandardJavaFileManager standard=compiler.getStandardFileManager(diagnostics,Locale.ROOT,StandardCharsets.UTF_8)) {
                JavaFileManager manager=new ForwardingJavaFileManager<StandardJavaFileManager>(standard){
                    public JavaFileObject getJavaFileForOutput(Location where,String name,JavaFileObject.Kind kind,FileObject sibling){Bytecode file=new Bytecode(name,kind);bytecode.put(name,file);return file;}
                };
                boolean success=compiler.getTask(null,manager,diagnostics,Arrays.asList("-proc:none","-g:none","-Xlint:none","-classpath",classPath),null,Collections.singletonList(new Source(className,prepared))).call();
                if(!success){StringBuilder messages=new StringBuilder();for(Diagnostic<?> d:diagnostics.getDiagnostics())if(d.getKind()==Diagnostic.Kind.ERROR)messages.append("第 ").append(d.getLineNumber()).append(" 行：").append(d.getMessage(Locale.ROOT)).append('\n');throw new IllegalArgumentException(messages.toString());}
            }
            ClassLoader loader=new ClassLoader(Trace.class.getClassLoader()){
                protected Class<?> findClass(String name)throws ClassNotFoundException{Bytecode file=bytecode.get(name);if(file==null)return super.findClass(name);byte[] bytes=file.bytes.toByteArray();return defineClass(name,bytes,0,bytes.length);}
            };
            System.setIn(new ByteArrayInputStream(input.getBytes(StandardCharsets.UTF_8)));System.setOut(new PrintStream(output,true,StandardCharsets.UTF_8));System.setErr(new PrintStream(errors,true,StandardCharsets.UTF_8));
            Class<?> main=loader.loadClass(className);
            Method entry=main.getDeclaredMethod("main",String[].class);
            if(!Modifier.isPublic(entry.getModifiers())||!Modifier.isStatic(entry.getModifiers())||entry.getReturnType()!=void.class)throw new IllegalArgumentException("入口必须是 public static void main(String[] args)。");
            entry.setAccessible(true);if(streaming)push("{\"type\":\"execution\"}");entry.invoke(null,(Object)new String[0]);
            if(frames.size()<limit)frame(currentLine,"end","end");
        }catch(Throwable failure){while(failure instanceof InvocationTargetException && failure.getCause()!=null)failure=failure.getCause();error=failure.getClass().getSimpleName()+": "+message(failure);}
        finally{System.setIn(oldIn);System.setOut(oldOut);System.setErr(oldErr);}
        return "{\"frames\":["+String.join(",",frames)+"],\"stdout\":"+quote(output.text())+",\"stderr\":"+quote(errors.text())+(error==null?"":",\"error\":"+quote(error))+",\"elapsed\":"+((System.nanoTime()-start)/1000000)+"}";
    }
    public static void main(String[] args)throws Exception {
        String prepared=Files.readString(Path.of(args[1]),StandardCharsets.UTF_8),original=Files.readString(Path.of(args[2]),StandardCharsets.UTF_8),input=Files.readString(Path.of(args[3]),StandardCharsets.UTF_8);
        PrintStream utf8=new PrintStream(new FileOutputStream(FileDescriptor.out),true,StandardCharsets.UTF_8);
        utf8.print(run(args[0],prepared,original,input,args.length>4?Integer.parseInt(args[4]):1800,System.getProperty("java.class.path"),false));
    }
}
