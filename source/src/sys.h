// What the hardware gives us: storage, time, settings, Wi-Fi. The simulator build swaps in a folder on the PC.
#pragma once
#ifdef UPRIGHT // build flag: held like a phone, 240 x 320. Without it the screen is 320 x 240
static constexpr bool TALL=true;
#else
static constexpr bool TALL=false;
#endif
#ifdef CYD
#define LOWMEM
#define BOARD "yellow display"
#include "cyd.h"
#else
#define BOARD "M5Stack"
#include <M5Unified.h>
#endif
#include <string>
#include <vector>
#include <algorithm>
#include <functional>
#include <stdexcept>
#include <math.h>
#include <time.h>
#include <sys/time.h>
#include <sys/stat.h>
#include <dirent.h>
#include <unistd.h>
using std::string; using std::vector;
#ifndef SIM
#include <LittleFS.h>
#include <Preferences.h>
#include <WiFi.h>
#include <esp_http_client.h>
#include <esp_crt_bundle.h>
#define ROOT "/fs"
#else
#ifdef UPRIGHT
#define SIMWAY "/tmp/openos-up"
#else
#define SIMWAY "/tmp/openos"
#endif
#ifdef LOWMEM
#define ROOT SIMWAY "-sim-low"
#else
#define ROOT SIMWAY "-sim"
#endif
using lgfx::millis; using lgfx::delay; static long random(long n){ return rand()%n; }
#endif

struct Settings { int dark=0, bright=160, sound=1, tz=420, wall=0, lock=5, alarm=420, alarmOn=0, miss=0; string ssid, pass, pin, salt; bool clock=false; } S;

#ifndef SIM
static Preferences prefs;
static void loadSettings(){ prefs.begin("openos"); S.dark=prefs.getInt("dark",0); S.bright=prefs.getInt("bright",160); S.sound=prefs.getInt("sound",1); S.tz=prefs.getInt("tz",420); S.ssid=prefs.getString("ssid","").c_str(); S.pass=prefs.getString("pass","").c_str(); S.clock=prefs.getBool("clock",false); S.lock=prefs.getInt("lock",5); S.alarm=prefs.getInt("alarm",420)%1440; S.alarmOn=prefs.getInt("alarmOn",0); S.miss=prefs.getInt("miss",0); { string p=prefs.getString("pin","").c_str(); auto k=p.find(':'); if(k!=string::npos){ S.salt=p.substr(0,k); S.pin=p.substr(k+1); } } if(S.alarm<0)S.alarm=420; S.bright=std::max(10,std::min(255,S.bright)); S.tz=std::max(-720,std::min(840,S.tz)); }
static void saveSettings(){ prefs.putInt("dark",S.dark); prefs.putInt("bright",S.bright); prefs.putInt("sound",S.sound); prefs.putInt("tz",S.tz); prefs.putString("ssid",S.ssid.c_str()); prefs.putString("pass",S.pass.c_str()); prefs.putBool("clock",S.clock); prefs.putInt("lock",S.lock); prefs.putInt("alarm",S.alarm); prefs.putInt("alarmOn",S.alarmOn); prefs.putInt("miss",S.miss); prefs.putString("pin",S.pin.empty()?"":(S.salt+":"+S.pin).c_str()); /* one value, so losing power half way cannot spoil it */ }
static bool mountDisk(){ return LittleFS.begin(true, ROOT); }
static size_t diskUsed(){ return LittleFS.usedBytes(); } static size_t diskAll(){ return LittleFS.totalBytes(); }
static size_t freeRam(){ return ESP.getFreeHeap(); } static size_t bigRam(){ return ESP.getMaxAllocHeap(); }
#else
static void loadSettings(){} static void saveSettings(){}
static bool mountDisk(){ mkdir(ROOT,0755); return true; }
static size_t diskUsed(){ return 40960; } static size_t diskAll(){ return 3538944; } static size_t freeRam(){ return 200000; } static size_t bigRam(){ return 100000; }
#endif

static void applyTz(){ char b[24]; int m=abs(S.tz); snprintf(b,sizeof b,"UTC%c%d:%02d",S.tz>=0?'-':'+',m/60,m%60); setenv("TZ",b,1); tzset(); }
static bool timeOk(){ return time(nullptr)>1700000000; }
static void setClock(time_t t){ timeval v={t,0}; settimeofday(&v,nullptr); 
#ifndef CYD
  if(M5.Rtc.isEnabled()){ struct tm g; gmtime_r(&t,&g); M5.Rtc.setDateTime(&g); }
#endif
  S.clock=true; saveSettings(); }

#ifdef CYD
static void clockFromChip(){} // no clock chip: the time comes from Wi-Fi
#else
static void clockFromChip(){
#ifndef SIM
  if(!S.clock){ timeval z={0,0}; settimeofday(&z,nullptr); } // the chip was never set, so do not trust it
#endif
  if(!S.clock||!M5.Rtc.isEnabled())return; auto d=M5.Rtc.getDateTime(); struct tm t={}; t.tm_year=d.date.year-1900; t.tm_mon=d.date.month-1; t.tm_mday=d.date.date; t.tm_hour=d.time.hours; t.tm_min=d.time.minutes; t.tm_sec=d.time.seconds; setenv("TZ","UTC0",1); tzset(); time_t v=mktime(&t); applyTz(); if(v>1700000000){ timeval tv={v,0}; settimeofday(&tv,nullptr); } }
#endif
/* ---- passcode: only a salted hash is stored. It keeps people from tapping around, not from reading the chip over USB ---- */
#ifndef SIM
#include <mbedtls/sha256.h>
#include <esp_random.h>
static string hex(const uint8_t*b,int n){ string s; char c[3]; for(int i=0;i<n;i++){ snprintf(c,3,"%02x",b[i]); s+=c; } return s; }
static string newSalt(){ uint8_t b[16]; esp_fill_random(b,16); return hex(b,16); }
static string pinHash(const string&p){ uint8_t h[32]; string s=S.salt+p; mbedtls_sha256((const uint8_t*)s.data(),s.size(),h,0); for(int i=0;i<2000;i++)mbedtls_sha256(h,32,h,0); return hex(h,32); }
#else
static string newSalt(){ return std::to_string(rand()); } static string pinHash(const string&p){ return "h"+std::to_string(std::hash<string>()(S.salt+p)); }
#endif
static string hhmm(int m){ char b[8]; snprintf(b,sizeof b,"%02d:%02d",m/60%24,m%60); return b; }
static void beep(int f=880,int ms=60){ if(S.sound) M5.Speaker.tone(f,ms); }

/* ---- files: paths look like /home/a.txt and live under ROOT ---- */
struct Oops : std::runtime_error { using std::runtime_error::runtime_error; };
struct Entry { string name; bool dir; long size; };
static string real(const string&p){ return ROOT+(p=="/"?string(""):p); }
static bool isDir(const string&p){ struct stat s; return p=="/"||(stat(real(p).c_str(),&s)==0&&S_ISDIR(s.st_mode)); }
static bool isFile(const string&p){ struct stat s; return stat(real(p).c_str(),&s)==0&&!S_ISDIR(s.st_mode); }
static bool exists(const string&p){ return isDir(p)||isFile(p); }
static string dirOf(const string&p){ auto i=p.rfind('/'); return i==0||i==string::npos?"/":p.substr(0,i); }
static string baseOf(const string&p){ return p.substr(p.rfind('/')+1); }
static string join(const string&a,const string&b){ return a=="/"?"/"+b:a+"/"+b; }
static vector<Entry> listDir(const string&p){ vector<Entry> v; if(DIR*d=opendir(p=="/"?ROOT:real(p).c_str())){ while(auto e=readdir(d)){ string n=e->d_name; if(n=="."||n=="..")continue; struct stat s={}; stat(real(join(p,n)).c_str(),&s); v.push_back({n,S_ISDIR(s.st_mode),(long)s.st_size}); } closedir(d);} std::sort(v.begin(),v.end(),[](const Entry&a,const Entry&b){ return a.dir!=b.dir?a.dir:a.name<b.name; }); return v; }
static string readFile(const string&p,size_t max=65536){ if(isDir(p))throw Oops(baseOf(p)+": is a folder"); FILE*f=fopen(real(p).c_str(),"rb"); if(!f)throw Oops(p+": no such file"); string s; char b[512]; size_t n; while(s.size()<max&&(n=fread(b,1,sizeof b,f))>0)s.append(b,n); fclose(f); return s; }
static void writeFile(const string&p,const string&s,bool add=false){ if(isDir(p))throw Oops(p+": is a folder"); if(!isDir(dirOf(p)))throw Oops(dirOf(p)+": no such folder"); FILE*f=fopen(real(p).c_str(),add?"ab":"wb"); if(!f)throw Oops("can't write "+p); size_t n=fwrite(s.data(),1,s.size(),f); if(fclose(f)||n!=s.size())throw Oops("the disk is full"); }
static void makeDir(const string&p){ if(exists(p))throw Oops(p+": already exists"); if(!isDir(dirOf(p)))throw Oops(dirOf(p)+": no such folder"); if(mkdir(real(p).c_str(),0755))throw Oops("can't make "+p); }
static void removeAll(const string&p,int deep=0){ if(deep>12)return; if(isDir(p)){ for(auto&e:listDir(p))removeAll(join(p,e.name),deep+1); rmdir(real(p).c_str()); } else unlink(real(p).c_str()); }
static string normPath(string p,const string&cwd){ if(p.empty())return cwd; if(p[0]=='~')p="/home"+p.substr(1); if(p[0]!='/')p=join(cwd,p); vector<string> o; size_t i=0; while(i<p.size()){ auto j=p.find('/',i); if(j==string::npos)j=p.size(); string s=p.substr(i,j-i); if(s==".."){ if(!o.empty())o.pop_back(); } else if(!s.empty()&&s!=".")o.push_back(s); i=j+1; } string r; for(auto&s:o)r+="/"+s; return r.empty()?"/":r; }

/* ---- Wi-Fi ---- */
#ifndef SIM
static bool wifiUp(){ return WiFi.status()==WL_CONNECTED; }
static string wifiIp(){ return WiFi.localIP().toString().c_str(); }
static void syncTime(){ configTime(0,0,"pool.ntp.org","time.cloudflare.com","ntp.aliyun.com"); applyTz(); }
static bool wOff=false; static void wifiOff(){ wOff=true; WiFi.disconnect(true); WiFi.mode(WIFI_OFF); }
static void wifiStart(){ wOff=false; if(S.ssid.empty())return; WiFi.mode(WIFI_STA); WiFi.begin(S.ssid.c_str(),S.pass.c_str()); }
static bool wifiJoin(const string&s,const string&p){ wOff=false; WiFi.disconnect(); WiFi.mode(WIFI_STA); WiFi.begin(s.c_str(),p.c_str()); for(int i=0;i<60&&!wifiUp();i++)delay(250); if(!wifiUp())return false; S.ssid=s; S.pass=p; saveSettings(); syncTime(); return true; }
static vector<string> wifiScan(){ vector<string> v; WiFi.mode(WIFI_STA); int n=WiFi.scanNetworks(); for(int i=0;i<n;i++){ string s=WiFi.SSID(i).c_str(); if(!s.empty()&&std::find(v.begin(),v.end(),s)==v.end())v.push_back(s); } WiFi.scanDelete(); return v; }
static void wifiForget(){ WiFi.disconnect(true); S.ssid=S.pass=""; saveSettings(); }
// hands the page over piece by piece until sink says no. where: the address it ended up at, kind: what the server calls it
static string urlJoin(const string&base,string h);
static esp_err_t webEvent(esp_http_client_event_t*e){ if(e->event_id==HTTP_EVENT_ON_HEADER)try{ auto p=(string**)e->user_data; if(strlen(e->header_value)>1400)return ESP_OK; if(!strcasecmp(e->header_key,"Content-Type"))*p[0]=e->header_value; else if(!strcasecmp(e->header_key,"Location"))*p[1]=e->header_value; }catch(...){} return ESP_OK; } // nothing may be thrown through the C code that calls this
static void httpStream(const string&u,const std::function<bool(const char*,int)>&sink,string&where,string&kind){ if(!wifiUp())throw Oops("not on Wi-Fi. Join one in Settings, or: wifi NAME PASSWORD"); string loc; string*io[]={&kind,&loc}; vector<char> b(1536); esp_http_client_config_t c={}; c.url=u.c_str(); c.timeout_ms=10000; c.crt_bundle_attach=esp_crt_bundle_attach; c.user_agent="openOS/1.2 (small text browser)"; c.event_handler=webEvent; c.user_data=io; c.buffer_size=1536; c.buffer_size_tx=1536; auto h=esp_http_client_init(&c); if(!h)throw Oops("that address is not valid"); struct End{ esp_http_client_handle_t h; ~End(){ esp_http_client_cleanup(h); } } end{h};
  where=u; esp_err_t e=esp_http_client_open(h,0); if(e==ESP_OK&&esp_http_client_fetch_headers(h)<0)e=ESP_FAIL; for(int i=0;i<5&&e==ESP_OK;i++){ int st=esp_http_client_get_status_code(h); string to=st>299&&st<400?urlJoin(where,loc):""; if(to.empty())break; esp_http_client_read(h,b.data(),b.size()); if(esp_http_client_set_url(h,to.c_str())!=ESP_OK)break; esp_http_client_close(h); where=to; loc=kind=""; e=esp_http_client_open(h,0); if(e==ESP_OK&&esp_http_client_fetch_headers(h)<0)e=ESP_FAIL; } if(e!=ESP_OK)throw Oops("could not reach "+u.substr(0,80));
  uint32_t t=millis(); int n; while((n=esp_http_client_read(h,b.data(),b.size()))>0)if(!sink(b.data(),n)||millis()-t>40000)break; }
static string httpGet(const string&u,size_t max=6000){ string s,w,k; httpStream(u,[&](const char*b,int n){ s.append(b,n); return s.size()<max; },w,k); return s; }
#else
static bool simUp=false; static bool wifiUp(){ return simUp; } static string wifiIp(){ return "192.168.1.20"; } static void syncTime(){} static bool wOff=false; static void wifiStart(){ wOff=false; simUp=!S.ssid.empty(); } static void wifiOff(){ wOff=true; simUp=false; }
static bool wifiJoin(const string&s,const string&p){ if(p!="secret")return false; S.ssid=s; S.pass=p; return simUp=true; } static vector<string> wifiScan(){ return {"Home Wi-Fi","Cafe","Studio 5G"}; } static void wifiForget(){ simUp=false; S.ssid=""; }
static std::function<string(string&,string&)> simWeb; // address and kind in, page out
static void httpStream(const string&u,const std::function<bool(const char*,int)>&sink,string&where,string&kind){ if(!simUp)throw Oops("not on Wi-Fi. Join one in Settings, or: wifi NAME PASSWORD"); where=u; string s=simWeb?simWeb(where,kind):"(simulated page)\n"; for(size_t i=0;i<s.size();i+=700)if(!sink(s.data()+i,std::min<size_t>(700,s.size()-i)))break; }
static string httpGet(const string&u,size_t max=6000){ string s,w,k; httpStream(u,[&](const char*b,int n){ s.append(b,n); return s.size()<max; },w,k); return s; }
#endif
