// A portable umbrella for GNU-style teaching sources; the compiler is Clang/WASI.
export const standardHeader = `#pragma once
${['algorithm', 'array', 'bitset', 'cassert', 'cctype', 'cerrno', 'cfloat', 'climits', 'clocale', 'cmath', 'complex', 'cstddef', 'cstdint', 'cstdio', 'cstdlib', 'cstring', 'ctime', 'cwchar', 'cwctype', 'deque', 'exception', 'fstream', 'functional', 'iomanip', 'ios', 'iosfwd', 'iostream', 'istream', 'iterator', 'limits', 'list', 'locale', 'map', 'memory', 'new', 'numeric', 'optional', 'ostream', 'queue', 'random', 'ratio', 'regex', 'scoped_allocator', 'set', 'sstream', 'stack', 'stdexcept', 'streambuf', 'string', 'string_view', 'tuple', 'type_traits', 'typeindex', 'typeinfo', 'unordered_map', 'unordered_set', 'utility', 'valarray', 'variant', 'vector'].map((name) => `#include <${name}>`).join('\n')}
`;

export const traceHeader = String.raw`#pragma once
#include <bits/stdc++.h>
#ifndef ASTRA_MAX_FRAMES
#define ASTRA_MAX_FRAMES 1800
#endif
namespace __astra {
struct Variable {std::string id,name,type;std::function<std::string()> read;std::string objectId;};
struct Call {int id;std::string name;std::map<std::string,Variable> registry;std::vector<std::string> visible;};
struct Region {std::uintptr_t begin,end;bool initialized;};
struct State {int serial=0,count=0,objectSerial=0;std::vector<Call> calls;std::unordered_map<const void*,bool> initialized;std::unordered_map<const void*,std::string> identities;std::vector<Region> regions;};
inline State& state(){static State s;return s;}
inline std::string quote(const std::string& value){std::string out="\"";const char* hex="0123456789abcdef";for(unsigned char c:value){switch(c){case '"':out+="\\\"";break;case '\\':out+="\\\\";break;case '\n':out+="\\n";break;case '\r':out+="\\r";break;case '\t':out+="\\t";break;default:if(c<32){out+="\\u00";out+=hex[c>>4];out+=hex[c&15];}else out+=static_cast<char>(c);}}return out+'"';}
inline bool readable(const void* address){auto& s=state();auto found=s.initialized.find(address);if(found!=s.initialized.end())return found->second;auto n=reinterpret_cast<std::uintptr_t>(address);for(auto it=s.regions.rbegin();it!=s.regions.rend();++it)if(n>=it->begin&&n<it->end)return it->initialized;return true;}
template<class T>std::string typeName(){std::string s=__PRETTY_FUNCTION__;auto begin=s.find("T = ");if(begin==std::string::npos)return "C++";begin+=4;auto end=s.rfind(']');auto semi=s.find(';',begin);if(semi!=std::string::npos&&semi<end)end=semi;return s.substr(begin,end-begin);}
template<class T>struct IsArray:std::false_type{};template<class T,std::size_t N>struct IsArray<std::array<T,N>>:std::true_type{};
template<class T>void identity(const T& value){if constexpr(!std::is_arithmetic_v<T> && !std::is_pointer_v<T> && !std::is_enum_v<T>){auto& s=state();s.identities[std::addressof(value)]="cpp-object-"+std::to_string(++s.objectSerial);}}
template<class T>void initialize(const T& value,bool initialized){state().initialized[std::addressof(value)]=initialized||(!std::is_scalar_v<T>&&!IsArray<T>::value);identity(value);}
template<class T,std::size_t N>void array(const T(&value)[N],bool initialized){auto& s=state();auto start=reinterpret_cast<std::uintptr_t>(std::addressof(value));for(auto it=s.initialized.begin();it!=s.initialized.end();){auto at=reinterpret_cast<std::uintptr_t>(it->first);if(at>=start&&at<start+sizeof(value))it=s.initialized.erase(it);else ++it;}s.regions.push_back({start,start+sizeof(value),initialized});identity(value);}
template<class T,std::size_t N>void initialize(const std::array<T,N>& value,bool initialized){auto& s=state();auto start=reinterpret_cast<std::uintptr_t>(value.data());for(auto it=s.initialized.begin();it!=s.initialized.end();){auto at=reinterpret_cast<std::uintptr_t>(it->first);if(at>=start&&at<start+sizeof(T)*N)it=s.initialized.erase(it);else ++it;}s.regions.push_back({start,start+sizeof(T)*N,initialized});identity(value);}
template<class T>void ensure(const T& value){auto address=std::addressof(value);auto n=reinterpret_cast<std::uintptr_t>(address);for(const auto&r:state().regions)if(n>=r.begin&&n<r.end)return;if(!state().initialized.count(address))initialize(value,true);}
template<class T>void touch(const T& value){state().initialized[std::addressof(value)]=true;}
template<class T>struct Pair:std::false_type{};template<class A,class B>struct Pair<std::pair<A,B>>:std::true_type{};
template<class T,class=void>struct Iterable:std::false_type{};template<class T>struct Iterable<T,std::void_t<decltype(std::begin(std::declval<const T&>())),decltype(std::end(std::declval<const T&>()))>>:std::true_type{};
template<class T>struct Queue:std::false_type{};template<class T,class C>struct Queue<std::queue<T,C>>:std::true_type{};
template<class T>struct Stack:std::false_type{};template<class T,class C>struct Stack<std::stack<T,C>>:std::true_type{};
template<class T>struct Priority:std::false_type{};template<class T,class C,class Compare>struct Priority<std::priority_queue<T,C,Compare>>:std::true_type{};
template<class Q>struct AdapterAccess:Q{static decltype(auto) container(const Q&q){return (q.*&AdapterAccess::c);}};
template<class T>std::string value(const T& v,int depth=0){
 if(depth>4)return quote("…");
 if constexpr(std::is_same_v<T,bool>)return v?"true":"false";
 else if constexpr(std::is_same_v<T,char>||std::is_same_v<T,signed char>||std::is_same_v<T,unsigned char>)return quote(std::string(1,static_cast<char>(v)));
 else if constexpr(std::is_integral_v<T>){if constexpr(sizeof(T)>8){using U=std::make_unsigned_t<T>;bool negative=std::is_signed_v<T>&&(v<0);U n=static_cast<U>(v);if(negative)n=U(0)-n;std::string s;do{s+=static_cast<char>('0'+n%10);n/=10;}while(n);if(negative)s+='-';std::reverse(s.begin(),s.end());return quote(s);}else{auto s=std::to_string(v);if constexpr(sizeof(T)>=8){long double n=v;if(n>9007199254740991.0L||n< -9007199254740991.0L)return quote(s);}return s;}}
 else if constexpr(std::is_floating_point_v<T>){if(!std::isfinite(v))return quote(std::to_string(v));std::ostringstream out;out<<std::setprecision(std::numeric_limits<T>::max_digits10)<<v;return out.str();}
 else if constexpr(std::is_same_v<T,std::string>||std::is_same_v<T,std::string_view>)return quote(std::string(v.substr(0,3000)));
 else if constexpr(std::is_same_v<T,std::nullptr_t>)return "null";
 else if constexpr(std::is_pointer_v<T>){if(v==nullptr)return "null";std::ostringstream out;out<<static_cast<const void*>(v);return quote(out.str());}
 else if constexpr(std::is_enum_v<T>)return std::to_string(static_cast<std::underlying_type_t<T>>(v));
 else if constexpr(Pair<T>::value)return "["+value(v.first,depth+1)+","+value(v.second,depth+1)+"]";
 else if constexpr(Queue<T>::value||Stack<T>::value||Priority<T>::value)return value(AdapterAccess<T>::container(v),depth+1);
 else if constexpr(Iterable<T>::value||std::is_array_v<T>){std::string out="[";int n=0;for(const auto& item:v){if(n>=40)break;if(n++)out+=",";if(readable(std::addressof(item)))out+=value(item,depth+1);else out+=quote("未观察到初始化");}return out+"]";}
 else return quote("<"+typeName<T>()+">");
}
template<class T>Variable variable(const std::string&id,const std::string&name,const T& v){auto address=std::addressof(v);std::string object;auto it=state().identities.find(address);if(it!=state().identities.end())object=it->second;return {id,name,typeName<T>(),[&v](){if constexpr(std::is_array_v<T>||IsArray<T>::value)return value(v);else return readable(std::addressof(v))?value(v):quote("未观察到初始化");},object};}
inline std::string scopes(){std::string out="[";bool first=true;for(const auto& call:state().calls){if(!first)out+=",";first=false;out+="{\"id\":"+quote("cpp-"+std::to_string(call.id))+",\"name\":"+quote(call.name)+",\"variables\":[";bool firstVar=true;for(const auto&id:call.visible){auto it=call.registry.find(id);if(it==call.registry.end())continue;const auto&v=it->second;if(!firstVar)out+=",";firstVar=false;out+="{\"name\":"+quote(v.name)+",\"type\":"+quote(v.type)+",\"value\":"+v.read();if(!v.objectId.empty())out+=",\"objectId\":"+quote(v.objectId);out+="}";}out+="]}";}return out+"]";}
inline void emit(int line,const std::string&phase,const std::string&kind,const std::string&expression=""){auto&s=state();if(s.count>=ASTRA_MAX_FRAMES){std::fflush(nullptr);std::_Exit(77);}std::cout.flush();std::string record="\036ASTRA_TRACE:{\"line\":"+std::to_string(line)+",\"phase\":"+quote(phase)+",\"kind\":"+quote(kind)+",\"scopes\":"+scopes()+expression+"}\n";std::fwrite(record.data(),1,record.size(),stderr);std::fflush(stderr);++s.count;}
inline void hit(int line,const std::string&phase,const std::string&kind,std::initializer_list<Variable> variables){if(state().calls.empty())return;auto&call=state().calls.back();call.visible.clear();for(const auto&v:variables){call.visible.push_back(v.id);call.registry[v.id]=v;}emit(line,phase,kind);}
inline void keep(int line,std::initializer_list<std::string> names){if(state().calls.empty())return;state().calls.back().visible.assign(names.begin(),names.end());emit(line,"after","statement");}
inline void condition(int line,bool result,const std::string&source,std::initializer_list<Variable> variables){if(state().calls.empty())return;auto&call=state().calls.back();call.visible.clear();for(const auto&v:variables){call.visible.push_back(v.id);call.registry[v.id]=v;}emit(line,"after","condition",",\"expression\":{\"source\":"+quote(source)+",\"result\":"+(result?"true":"false")+"}");}
struct Guard {int id;Guard(const std::string&name,int){id=++state().serial;state().calls.push_back({id,name,{},{}});}~Guard(){if(!state().calls.empty()&&state().calls.back().id==id)state().calls.pop_back();}};
}
`;
