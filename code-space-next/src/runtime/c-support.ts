export const cTraceHeader = String.raw`#pragma once
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <stddef.h>
#include <string.h>
#define __AS_IMPORT(name) __attribute__((import_module("astra"),import_name(name)))
extern int __as_type(const char*,int,size_t,int,size_t) __AS_IMPORT("type");
extern void __as_shape(int,int,size_t) __AS_IMPORT("shape");
extern void __as_field(int,const char*,size_t,int) __AS_IMPORT("field");
extern void __as_enter(const char*,int) __AS_IMPORT("enter");
extern void __as_leave(int,int,uintptr_t,size_t) __AS_IMPORT("leave");
extern void __as_bind(const char*,const char*,uintptr_t,size_t,int,int,int) __AS_IMPORT("bind");
extern void __as_visible(const char*,const char*) __AS_IMPORT("visible");
extern void __as_host_probe(int,int,int) __AS_IMPORT("probe");
extern void __as_host_condition(int,int,const char*) __AS_IMPORT("condition");
extern void __as_written(uintptr_t,size_t) __AS_IMPORT("written");
extern void __as_check(uintptr_t,size_t,int,uintptr_t,int) __AS_IMPORT("check");
extern void __as_allocated(uintptr_t,size_t,int) __AS_IMPORT("allocated");
extern void __as_freed(uintptr_t) __AS_IMPORT("freed");
extern void __as_resized(uintptr_t,uintptr_t,size_t) __AS_IMPORT("resized");
extern void __as_literal(uintptr_t,size_t) __AS_IMPORT("literal");
extern void __as_function(uintptr_t,const char*) __AS_IMPORT("function");
extern void __as_input_string(uintptr_t,int) __AS_IMPORT("input_string");
static void __as_register_globals(void);
static void __as_probe(int line,int phase,int kind){fflush(stdout);fflush(stderr);__as_host_probe(line,phase,kind);}
static void __as_condition(int line,int result,const char*source){fflush(stdout);fflush(stderr);__as_host_condition(line,result,source);}
static void* __as_malloc(size_t n,int line){(void)line;void*p=malloc(n);__as_allocated((uintptr_t)p,n,0);return p;}
static void* __as_calloc(size_t n,size_t size,int line){(void)line;void*p=calloc(n,size);__as_allocated((uintptr_t)p,n*size,1);return p;}
static void* __as_realloc(void*p,size_t n,int line){(void)line;uintptr_t before=(uintptr_t)p;void*after=realloc(p,n);__as_resized(before,(uintptr_t)after,n);return after;}
static void __as_free(void*p,int line){(void)line;uintptr_t before=(uintptr_t)p;free(p);__as_freed(before);}
static void* __as_memcpy(void*to,const void*from,size_t n,int line){__as_check((uintptr_t)to,n,line,(uintptr_t)to,0);__as_check((uintptr_t)from,n,line,(uintptr_t)from,1);void*r=memcpy(to,from,n);__as_written((uintptr_t)to,n);return r;}
static void* __as_memset(void*to,int value,size_t n,int line){__as_check((uintptr_t)to,n,line,(uintptr_t)to,0);void*r=memset(to,value,n);__as_written((uintptr_t)to,n);return r;}
static char* __as_strcpy(char*to,const char*from,int line){__as_check((uintptr_t)from,1,line,(uintptr_t)from,1);size_t n=strlen(from)+1;__as_check((uintptr_t)to,n,line,(uintptr_t)to,0);char*r=strcpy(to,from);__as_written((uintptr_t)to,n);return r;}
static char* __as_strcat(char*to,const char*from,int line){__as_check((uintptr_t)from,1,line,(uintptr_t)from,1);size_t before=strlen(to),n=strlen(from)+1;__as_check((uintptr_t)(to+before),n,line,(uintptr_t)to,0);char*r=strcat(to,from);__as_written((uintptr_t)(to+before),n);return r;}
static char* __as_fgets(char*to,int n,FILE*file,int line){if(n>0)__as_check((uintptr_t)to,(size_t)n,line,(uintptr_t)to,0);char*r=fgets(to,n,file);if(r)__as_input_string((uintptr_t)to,-1);return r;}
`;
