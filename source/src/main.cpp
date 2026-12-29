// openOS for M5Stack CoreS3 and Core2 (320 x 240), and, built with -DCYD, ESP32 yellow displays. -DUPRIGHT turns it into a 240 x 320 phone.
#include "sys.h"
#include "art.h"
#include "clockfont.h"
#include "shell.h"
#include "web.h"
#include "chess.h"
#include "chessart.h"
#include "panelart.h"

/* ---------- drawing ---------- */
static const int W=TALL?240:320,H=TALL?320:240,TB=TALL?26:0,BAR=TB+32; // upright screens have a status line above the title
#ifdef LOWMEM
// Not enough memory for a whole screen, so the same drawing runs once per strip and each strip is sent on its own.
static const int BAND=TALL?80:60;
struct Strip { M5Canvas s; int oy=0; Strip():s(&M5.Display){} void*getBuffer(){ return s.getBuffer(); } typedef uint32_t U;
  void setClipRect(int x,int y,int w,int h){ int a=std::max(0,y-oy),b=std::min(BAND,y-oy+h); if(b>a)s.setClipRect(x,a,w,b-a); else s.setClipRect(0,0,0,0); off=b<=a; } bool off=false;
  bool out(int y,int h){ return off||y+h<=oy||y>=oy+BAND; }
  void fillScreen(U c){ s.fillScreen(c); } void fillRect(int x,int y,int w,int h,U c){ if(!out(y,h))s.fillRect(x,y-oy,w,h,c); } void drawFastHLine(int x,int y,int w,U c){ if(!out(y,1))s.drawFastHLine(x,y-oy,w,c); }
  void fillSmoothRoundRect(int x,int y,int w,int h,int r,U c){ if(!out(y,h))s.fillSmoothRoundRect(x,y-oy,w,h,r,c); } void drawRoundRect(int x,int y,int w,int h,int r,U c){ if(!out(y,h))s.drawRoundRect(x,y-oy,w,h,r,c); }
  void drawWideLine(int x,int y,int X,int Y,float r,U c){ if(!out(std::min(y,Y)-3,abs(Y-y)+7))s.drawWideLine(x,y-oy,X,Y-oy,r,c); } void fillSmoothCircle(int x,int y,int r,U c){ if(!out(y-r-1,2*r+3))s.fillSmoothCircle(x,y-oy,r,c); } void drawCircle(int x,int y,int r,U c){ if(!out(y-r-1,2*r+3))s.drawCircle(x,y-oy,r,c); }
}; static Strip cv;
#define ROW0 cv.oy
#define ROWS BAND
#else
static M5Canvas cv(&M5.Display);
#define ROW0 0
#define ROWS H
#endif
typedef uint32_t Col;
static Col BG,INK,SOFT,MID,LINE,ACC;
static void theme(){ if(S.dark){ BG=0x000000;INK=0xF2F2F2;SOFT=0x202020;MID=0x9B9B9B;LINE=0x303030;ACC=0xFF5A42; } else { BG=0xFFFFFF;INK=0x111111;SOFT=0xEFEFEF;MID=0x6A6A6A;LINE=0xDCDCDC;ACC=0xE5341D; } }
static int cx0=0,cy0=0,cx1=W,cy1=H; // clip
static void clip(int x,int y,int w,int h){ cx0=x;cy0=y;cx1=x+w;cy1=y+h;cv.setClipRect(x,y,w,h); }
static void noclip(){ clip(0,0,W,H); }
static inline void dot(int x,int y,int a,Col c){ if(!a||x<cx0||y<cy0||x>=cx1||y>=cy1||y<ROW0||y>=ROW0+ROWS)return; uint16_t*p=(uint16_t*)cv.getBuffer()+(y-ROW0)*W+x; uint16_t v=__builtin_bswap16(*p); int r=(v>>11)<<3,g=((v>>5)&63)<<2,b=(v&31)<<3; r|=r>>5;g|=g>>6;b|=b>>5; int R=c>>16,G=(c>>8)&255,B=c&255; r+=(R-r)*a/15;g+=(G-g)*a/15;b+=(B-b)*a/15; *p=__builtin_bswap16((r>>3)<<11|(g>>2)<<5|b>>3); }
static void shade(const uint8_t*b,int x,int y,int w,int h,Col c){ if(y+h<=ROW0||y>=ROW0+ROWS)return; for(int i=0;i<w*h;i++)dot(x+i%w,y+i/w,i&1?b[i>>1]&15:b[i>>1]>>4,c); }
static int tw(const Font&f,const string&s){ int w=0; for(unsigned char c:s){ if(c>=128&&c<192)continue; if(c>=128)c='?'; if(c>=f.first&&c<=f.last)w+=f.g[c-f.first].adv; } return w; }
enum{L,C,R};
static int text(const Font&f,int x,int y,const string&s,Col c,int al=L){ if(al)x-=al==C?tw(f,s)/2:tw(f,s); for(unsigned char ch:s){ if(ch>=128&&ch<192)continue; if(ch>=128)ch='?'; if(ch<f.first||ch>f.last)continue; auto&g=f.g[ch-f.first]; if(g.w)shade(f.bits+g.off,x+g.x,y+g.y,g.w,g.h,c); x+=g.adv; } return x; }
static string fitTo(const Font&f,string s,int w){ if(tw(f,s)<=w)return s; while(!s.empty()&&tw(f,s+"...")>w)s.pop_back(); return s+"..."; }
static void box(int x,int y,int w,int h,int r,Col c){ cv.fillSmoothRoundRect(x,y,w,h,r,(uint32_t)c); }

/* ---------- touch targets: every screen lists its own while drawing ---------- */
struct Hit{ int x,y,w,h,id; }; static vector<Hit> hits; static int held=-1;
static bool dirty=true;
static void hit(int x,int y,int w,int h,int id){ hits.push_back({x,y,w,h,id}); }
static void button(int x,int y,int w,int h,const string&s,int id,bool on=false,Col ink=0){ bool d=held==id; box(x,y,w,h,8,on?INK:d?LINE:SOFT); text(F_M,x+w/2,y+(h-F_M.line)/2,s,on?BG:ink?ink:INK,C); hit(x,y,w,h,id); }

enum App{HOME,CALC,CLOCK,FILES,TERM,NOTES,PAINT,SET,WEB,STORE,CHESS,EDIT,LOCK}; static const int APPS=10;
static int app=HOME,backTo=HOME; static const char*NAMES[]={"openOS","Calculator","Clock","Files","Terminal","Notes","Paint","Settings","Browser","App Store","Chess","Edit","Lock"};
static const uint8_t*ICONS[]={0,I_calc,I_clock,I_files,I_terminal,I_notes,I_paint,I_settings,I_web,I_store,I_chess};
static string toastText; static uint32_t toastEnd=0; static void toast(const string&s,int ms=2200){ toastText=s; toastEnd=std::max<uint32_t>(1,millis()+ms); dirty=true; }
static int64_t now64(){ static uint32_t last=0; static int64_t up=0; uint32_t n=millis(); if(n<last)up+=1LL<<32; last=n; return up+n; } // millis() starts over after 49 days, this does not
static string ask; static std::function<void()> askYes; // yes or no question
static const int ID_BACK=9000,ID_YES=9001,ID_NO=9002,ID_STOP=9003,ID_MORE=9004,ID_LOCK=9005,ID_ISLE=9006,ID_SHUT=9007,ID_A=9008,ID_B=9009,ID_CLOCK=9010,ID_PANEL=9012,KEY=8000;
static void go(int a);
static int scroll=0,scrollMax=0; static int LISTH=H-BAR;

/* ---------- on-screen keyboard ---------- */
static int kbMode=0; // 0 abc 1 ABC 2 123
static const char*KB[4][3]={{"qwertyuiop","asdfghjkl","zxcvbnm."},{"QWERTYUIOP","ASDFGHJKL","ZXCVBNM,"},{"1234567890","-/~|>*$'\"&","()[]=+;:?!"},{"1234567890","#@_%\\^`{}<","&*+=~|,.!?"}};
static const int KR=TALL?36:29,KBH=KR*4,KW=W/10; enum{K_DEL=KEY+1,K_SHIFT,K_NUM,K_SPACE,K_OK,K_HIDE,K_SYM};
static void keyCap(int x,int y,int w,const string&s,int id,Col c=0){ bool d=held==id; box(x+1,y+1,w-2,KR-2,5,d?INK:SOFT); text(F_M,x+w/2,y+(KR-21)/2,s,d?BG:c?c:INK,C); hit(x,y,w,KR,id); }
static void drawKeys(const char*ok){ int y=H-KBH; cv.fillRect(0,y,W,KBH,(uint32_t)BG); cv.drawFastHLine(0,y,W,(uint32_t)LINE); for(int r=0;r<3;r++){ string s=KB[kbMode][r]; int n=s.size(),w=KW,x=kbMode<2&&r==1?KW/2:0; if(kbMode<2&&r==2){ keyCap(0,y+2*KR,KW,"^",K_SHIFT,kbMode==1?ACC:0); x=KW; } for(int i=0;i<n;i++)keyCap(x+i*w,y+r*KR,w,string(1,s[i]),KEY+100+(uint8_t)s[i]); if(kbMode<2&&r==2)keyCap(x+n*w,y+2*KR,W-x-n*w,"<",K_DEL); }
  y+=3*KR; const int a=TALL?38:44,h=TALL?28:36,o=TALL?50:64,m=a+h,e=W-o,q=TALL?36:44; keyCap(0,y,a,kbMode>=2?"abc":"123",K_NUM); keyCap(a,y,h,"v",K_HIDE); if(kbMode>=2){ keyCap(m,y,e-m-2*q,"space",K_SPACE); keyCap(e-2*q,y,q,kbMode==2?"#@_":"123",K_SYM); keyCap(e-q,y,q,"<",K_DEL); } else keyCap(m,y,e-m,"space",K_SPACE); keyCap(e,y,o,ok,K_OK); }
// returns the letter, 8 for delete, 10 for the OK key, 0 when the keyboard handled it itself, -1 if it was not a key
static int keyOf(int id){ if(id>=KEY+100&&id<KEY+300){ int c=id-KEY-100; if(kbMode==1)kbMode=0; return c; } switch(id){ case K_DEL:return 8; case K_SPACE:return ' '; case K_OK:return 10; case K_SHIFT:kbMode=kbMode==1?0:1; return 0; case K_NUM:kbMode=kbMode>=2?0:2; return 0; case K_SYM:kbMode=kbMode==2?3:2; return 0; } return -1; }

static int titleW=W-90; static string shortDate(const char*); static void drawStatus(){ int b=M5.Power.getBatteryLevel(); if(timeOk())text(F_S,12,7,shortDate("%H:%M"),INK); if(b>=0||wifiUp())text(F_S,W-12,7,b>=0?std::to_string(b)+"%":"Wi-Fi",MID,R); hit(W-78,0,78,TB,ID_PANEL); }
static void bar(const string&t){ if(TALL)drawStatus(); text(F_B,12,TB+6,fitTo(F_B,t,titleW),INK); hit(W-52,TB,52,36,ID_BACK); Col c=held==ID_BACK?ACC:INK; for(int i=0;i<2;i++){ cv.drawWideLine(W-31,TB+11,W-20,TB+22,1,(uint32_t)c); cv.drawWideLine(W-20,TB+11,W-31,TB+22,1,(uint32_t)c); } cv.drawFastHLine(0,BAR-1,W,(uint32_t)LINE); }

static string nextRing(); static void lock(); static void unlock(); static bool panel,torch;

/* ---------- apps from the store: small scripts in /apps. The first line is "# Name|version" ---------- */
struct Mine{ string file,name; int ver; }; static vector<Mine> mine; static int hpage=0; static const int ORDER[]={CALC,CLOCK,NOTES,PAINT,WEB,STORE,CHESS,FILES,SET,TERM},MINE=400,ID_PAGE=9011;
static void loadMine(){ mine.clear(); for(auto&e:listDir("/apps")){ if(e.dir||e.name.size()<5||e.name.substr(e.name.size()-4)!=".app"||mine.size()>=31)continue; try{ string l=readFile("/apps/"+e.name,80); l=l.substr(0,l.find('\n')); if(l.compare(0,2,"# "))l="# "+e.name.substr(0,e.name.size()-4); auto b=l.find('|'); string n=Shell::trim(l.substr(2,b==string::npos?b:b-2)); mine.push_back({e.name.substr(0,e.name.size()-4),n.empty()?"App":n,b==string::npos?1:atoi(l.c_str()+b+1)}); }catch(Oops&){} } }
/* ---------- home ---------- */
static const int PER=TALL?12:8,CW=W/4; static const char*NOTIME=TALL?"Join Wi-Fi to set the time":"Join Wi-Fi in Settings to set the time";
static void drawHome(){
  int b=M5.Power.getBatteryLevel(); const bool al=S.alarmOn&&timeOk(); if(TALL&&al)text(F_S,12,7,"Alarm "+hhmm(S.alarm),MID); else if(wifiUp())text(F_S,12,7,"Wi-Fi",MID); if(b>=0)text(F_S,W-12,7,std::to_string(b)+"%",MID,R);
  text(F_K,9,31,timeOk()?shortDate("%H:%M"):"--:--",INK); text(F_M,13,87,timeOk()?shortDate("%A, %d %B"):NOTIME,INK); if(!TALL&&al)text(F_S,W-12,69,"Alarm "+hhmm(S.alarm),MID,R);
  int n=APPS+mine.size(),pages=(n+PER-1)/PER; hpage=std::max(0,std::min(hpage,pages-1)); for(int i=0;i<PER&&hpage*PER+i<n;i++){ int k=hpage*PER+i,x=i%4*CW,y=(TALL?118:112)+i/4*(TALL?67:64),id=k<APPS?ORDER[k]:MINE+k-APPS; string t=k<APPS?NAMES[id]:mine[k-APPS].name; box(x+CW/2-21,y,42,42,12,held==id?LINE:SOFT); if(k<APPS)shade(ICONS[id],x+CW/2-14,y+7,ICON,ICON,INK); else text(F_B,x+CW/2,y+10,string(1,toupper((unsigned char)t[0])),ACC,C); text(F_S,x+CW/2,y+44,fitTo(F_S,t,TALL?60:78),INK,C); hit(x,y-4,CW,64,id); }
  hit(0,28,W,80,ID_LOCK); hit(W-78,0,78,28,ID_PANEL); if(pages>1){ for(int i=0;i<pages;i++){ int x=W-16-(pages-1-i)*14; if(i==hpage)cv.fillSmoothCircle(x,97,4,(uint32_t)ACC); else cv.fillSmoothCircle(x,97,3,(uint32_t)MID); } hit(W-90,80,90,28,ID_PAGE); }
}

/* ---------- calculator ---------- */
static string sum_,note_; static bool done_=false; static const char*CK[]={"C","(",")","/","7","8","9","x","4","5","6","-","1","2","3","+","%","0",".","="};
static void drawCalc(){ text(F_S,12,BAR+5,note_,MID); string s=sum_.empty()?"0":sum_; const Font&f=tw(F_L,s)<W-90?F_L:F_B; string t=s; while(tw(f,t)>W-90)t.erase(0,1); text(f,W-12,BAR+(&f==&F_L?-4:14),t,INK,R); button(8,BAR+22,62,26,"Delete",20);
  for(int i=0;i<20;i++){ int x=TALL?5+i%4*58:6+i%4*78,y=TALL?122+i/4*39:88+i/4*30,w=TALL?55:74,h=TALL?36:28; bool op=i%4==3&&i<19; button(x,y,w,h,CK[i],i,i==19); if(op)cv.drawRoundRect(x,y,w,h,8,(uint32_t)LINE); } }
static void actCalc(int id){ if(id==20){ if(done_)sum_=""; else if(!sum_.empty())sum_.pop_back(); done_=false; } else if(id==0){ sum_="";note_="";done_=false; } else if(id==19){ if(sum_.empty())return; string e; for(char c:sum_)e+=c=='x'?'*':c; try{ note_=sum_+" ="; sum_=num(calcStr(e)); done_=true; }catch(Oops&x){ note_=x.what(); } return; }
  else { char c=CK[id][0]; bool op=strchr("/x-+",c); if(done_&&!op&&c!='%')sum_=""; done_=false; if(op&&c!='-'&&sum_.empty())return; if(op&&!sum_.empty()&&strchr("/x-+",sum_.back()))sum_.pop_back(); if(sum_.size()<40)sum_+=c; } note_=""; }

/* ---------- clock: the timer and alarm keep running in other apps and on the lock screen ---------- */
static int page=0; static string editPath; static int ctab=0; static int64_t tEnd=0,tLeft=0,tAll=0,swRun=0,swAcc=0,snooze=0; static int tSet=300; // tSet: seconds on the dial
enum{QUIET,TIMER,ALARM}; static int ringing=QUIET,rings=0; static uint32_t ringAt=0,ringFrom=0; static long alarmDone=0; // the minute the alarm last rang in
static void startTimer(int s){ tAll=(int64_t)s*1000; tEnd=std::max<int64_t>(1,now64()+tAll); tLeft=0; } static void stopTimer(){ tEnd=tLeft=0; }
static void setAlarm(int m){ S.alarmOn=m>=0; if(m>=0)S.alarm=m; snooze=0; alarmDone=time(nullptr)/60; saveSettings(); } // never rings in the minute it is set
static string mmss(int64_t ms,bool tenth){ char b[24]; int64_t s=tenth?ms/1000:(ms+999)/1000; if(tenth)snprintf(b,sizeof b,"%02d:%02d.%d",(int)(s/60),(int)(s%60),(int)(ms/100%10)); else if(s>=3600)snprintf(b,sizeof b,"%d:%02d:%02d",(int)(s/3600),(int)(s/60%60),(int)(s%60)); else snprintf(b,sizeof b,"%02d:%02d",(int)(s/60),(int)(s%60)); return b; }
static int64_t timeLeft(){ return tEnd?std::max<int64_t>(0,tEnd-now64()):tLeft; }
static string nextRing(){ if(tEnd)return "Timer "+mmss(timeLeft(),false); if(tLeft)return "Timer paused"; if(snooze)return "Snoozing"; if(S.alarmOn&&timeOk())return "Alarm "+hhmm(S.alarm); return ""; }
static void bigTime(int y,const string&t){ bool f=tw(F_XL,t)<=W-8; text(f?F_XL:F_L,W/2,f?y:y+20,t,INK,C); }
static const int DIAL[]={10,30,60,300,600,1500};
static void drawClock(){ const char*T[]={"Clock","Alarm","Timer","Stopwatch"}; static const int X[]={TALL?6:8,TALL?55:76,TALL?104:144,TALL?151:212},D[]={TALL?47:64,TALL?47:64,TALL?45:64,TALL?83:100}; for(int i=0;i<4;i++){ button(X[i],BAR+6,D[i],28,T[i],i,ctab==i); hit(X[i]-2,BAR,D[i]+4,38,i); }
  if(ctab==0){ const int o=TALL?60:0; text(F_XL,W/2,64+o,timeOk()?shortDate("%H:%M"):"--:--",INK,C); if(timeOk())text(F_B,W/2,150+o,shortDate("%S")+" s",ACC,C); text(F_M,W/2,178+o,timeOk()?shortDate("%A, %d %B %Y"):"Join Wi-Fi to set the time",MID,C); if(!timeOk())button(W/2-70,200+o,140,36,"Open Settings",9); }
  else if(ctab==1){ text(F_XL,W/2,TALL?96:64,hhmm(S.alarm),S.alarmOn?INK:MID,C); if(TALL){ button(18,196,46,38,"-",30); button(68,196,46,38,"+",31); button(126,196,46,38,"-",32); button(176,196,46,38,"+",33); } else { button(8,72,40,34,"+",31); button(8,112,40,34,"-",30); button(W-48,72,40,34,"+",33); button(W-48,112,40,34,"-",32); } text(F_M,W/2,TALL?244:158,!timeOk()?"Join Wi-Fi first, to set the time":snooze?"Snoozing for 5 minutes":S.alarmOn?"Rings every day":"Off",MID,C); button(W/2-100,TALL?272:188,200,40,S.alarmOn?"Turn off":"Turn on",14,!S.alarmOn); }
  else if(ctab==2&&(tEnd||tLeft)){ int64_t l=timeLeft(); const int o=TALL?52:0; bigTime(62+o,mmss(l,false)); int w=W-48; box(24,154+o,w,6,3,SOFT); int k=tAll>0?(int)(w*std::min(l,tAll)/tAll):0; if(k>=6)box(24,154+o,k,6,3,ACC); const int bw=TALL?70:86,bp=TALL?75:93,b0=TALL?10:24; button(b0,180+o,bw,40,tEnd?"Pause":"Resume",10,true); button(b0+bp,180+o,bw,40,"+1 min",15); button(b0+2*bp,180+o,bw,40,"Cancel",11); }
  else if(ctab==2){ char b[12]; snprintf(b,12,"%d:%02d",tSet/60,tSet%60); static const char*N[]={"10 s","30 s","1 min","5 min","10 min","25 min"};
    if(TALL){ bigTime(76,b); for(int i=0;i<2;i++){ const int x=8+i*116; button(x,158,36,34,"-",34+2*i); text(F_M,x+54,166,i?"sec":"min",MID,C); button(x+72,158,36,34,"+",35+2*i); } } else { bigTime(62,b); for(int i=0;i<2;i++){ const int x=i?W-48:8; button(x,72,40,34,"+",35+2*i); button(x,112,40,34,"-",34+2*i); } text(F_S,68,130,"min",MID,C); text(F_S,W-68,130,"sec",MID,C); }
    for(int i=0;i<6;i++){ const bool on=tSet==DIAL[i]; if(TALL)button(8+i%3*76,200+i/3*38,72,34,N[i],20+i,on); else { button(8+i*51,158,48,32,N[i],20+i,on); hit(7+i*51,154,51,40,20+i); } } button(8,TALL?278:197,W-16,TALL?38:37,"Start",16,true); }
  else { const int o=TALL?56:0; bigTime(64+o,mmss(swAcc+(swRun?now64()-swRun:0),true)); button(W/2-110,176+o,106,40,swRun?"Stop":"Start",12,true); button(W/2+4,176+o,106,40,"Reset",13); } }
static bool stepper(int id){ return app==CLOCK&&id>=30&&id<38; } // these repeat while held
static void actClock(int id){ if(id<4)ctab=id; else if(id==9)go(SET); else if(id==10){ if(tEnd){ tLeft=std::max<int64_t>(1,tEnd-now64()); tEnd=0; } else if(tLeft){ tEnd=now64()+tLeft; tLeft=0; } } else if(id==11)stopTimer(); else if(id==12){ if(swRun){ swAcc+=now64()-swRun; swRun=0; } else swRun=now64(); } else if(id==13)swRun=swAcc=0;
  else if(id==14)setAlarm(S.alarmOn?-1:S.alarm); else if(id==15){ (tEnd?tEnd:tLeft)+=60000; tAll=std::max(tAll,timeLeft()); } else if(id==16){ if(!tSet)throw Oops("Choose a time first"); startTimer(tSet); } else if(id>=20&&id<26)tSet=DIAL[id-20]; else if(id>=30&&id<34){ int d=id<32?60:1; S.alarm=(S.alarm+(id&1?d:1440-d))%1440; snooze=0; alarmDone=time(nullptr)/60; } else if(id==34||id==35)tSet=std::max(0,std::min(180,tSet/60+(id==35?1:-1)))*60+tSet%60; else if(id==36||id==37)tSet=tSet/60*60+(tSet%60+(id==37?1:59))%60; }
static uint32_t cardAt=0;
static void ring(int what){ cardAt=0; toastEnd=0; hits.clear(); ringing=what; rings=0; ringAt=0; ringFrom=millis(); held=-1; dirty=true; }
static const int RY=TALL?40:0; static void drawRing(){ hits.clear(); noclip(); cv.fillScreen((uint32_t)0xE5341D); text(F_B,W/2,18+RY,ringing==TIMER?"Time's up":"Alarm",0xFFFFFF,C); text(F_XL,W/2,38+RY,timeOk()?shortDate("%H:%M"):"00:00",0xFFFFFF,C); box(20,136+RY,W-40,50,10,0xFFFFFF); text(F_B,W/2,150+RY,"Stop",0x111111,C); hit(0,128+RY,W,64,ID_STOP); text(F_M,W/2,203+RY,ringing==TIMER?"+1 minute":"Snooze 5 minutes",0xFFFFFF,C); hit(0,194+RY,W,46,ID_MORE); }

/* ---------- lock screen: a desk clock. It comes back to whatever was open ---------- */
static int lockFrom=HOME,lockScroll=0; static uint32_t touched=0,lockedAt=0; static bool fresh=false,lockDrag=false; static int lockPos=0,lockGrab=0; static uint32_t lockBack=0; static void leave();
static int pad=0; static string code_,code1,padSay; enum{P_NONE,P_OPEN,P_OLD,P_NEW,P_AGAIN}; // the passcode pad: open the phone, check the old one, pick a new one, repeat it
static void padOpen(int p){ pad=p; code_=padSay=""; if(p!=P_AGAIN)code1=""; dirty=true; }
static void lock(){ if(app==LOCK)return; panel=torch=false; leave(); ask=""; cardAt=0; held=-1; padOpen(0); lockDrag=false; lockBack=0; lockFrom=app; lockScroll=scroll; app=LOCK; fresh=true; lockedAt=millis(); dirty=true; }
static void unlock(){ padOpen(0); app=lockFrom; scroll=lockScroll; touched=millis(); dirty=true; }
static void wantOpen(){ if(S.pin.empty())unlock(); else padOpen(P_OPEN); }
static const int LW=TALL?200:240,LH=TALL?44:38,LX=(W-LW)/2,LY=TALL?270:197,LMAX=LW-LH; // slide to open
static int knobAt(){ if(lockDrag||!lockBack)return lockDrag?lockPos:0; float t=(millis()-lockBack)/180.f; if(t>=1){ lockBack=0; return 0; } return lockPos*(1-t)*(1-t); }
static void drawSlide(){ const int k=knobAt(),x=LX+k,cx=x+LH/2,cy=LY+LH/2; box(LX,LY,LW,LH,LH/2,SOFT); clip(x+LH,LY,std::max(0,LX+LW-x-LH),LH); text(F_M,LX+(LW+LH)/2-4,LY+(LH-F_M.line)/2,"Slide to open",MID,C); noclip(); box(x+3,LY+3,LH-6,LH-6,(LH-6)/2,INK); cv.drawWideLine(cx-2,cy-5,cx+3,cy,1,(uint32_t)BG); cv.drawWideLine(cx+3,cy,cx-2,cy+5,1,(uint32_t)BG); }
static void drawLock(){ int b=M5.Power.getBatteryLevel(); if(b>=0)text(F_S,W-12,8,std::to_string(b)+"%",MID,R); text(F_S,12,8,"openOS",MID); if(TALL){ text(F_H,W/2-3,44,timeOk()?shortDate("%H"):"--",INK,C); text(F_H,W/2-3,130,timeOk()?shortDate("%M"):"--",INK,C); } else text(F_H,W/2-3,52,timeOk()?shortDate("%H:%M"):"--:--",INK,C); text(F_M,W/2,TALL?222:146,timeOk()?shortDate("%A, %d %B"):NOTIME,MID,C); string n=nextRing(); if(!n.empty())text(F_B,W/2,TALL?243:168,n,ACC,C); drawSlide(); }
/* wrong tries are counted in storage, so a restart does not clear the wait */
static int64_t padWait=0; static void setWait(){ static const int T[]={30,60,300,900}; padWait=S.miss<5?0:now64()+T[std::min(3,S.miss-5)]*1000LL; }
static string waitText(){ int64_t l=(padWait-now64()+999)/1000; return l<=0?"":l<100?"Wait "+std::to_string(l)+" s":"Wait "+std::to_string((l+59)/60)+" min"; }
static void drawPad(){ static const char*T[]={"","Enter passcode","Your passcode now","New passcode","Type it again"}; const int cx=TALL?W/2:66,dy=TALL?98:126; if(pad==P_OPEN)text(F_L,cx,TALL?2:14,timeOk()?shortDate("%H:%M"):"",INK,C); text(F_M,cx,TALL?64:86,T[pad],INK,C); for(int i=0;i<4;i++){ int x=cx-39+i*26; if(i<(int)code_.size())cv.fillSmoothCircle(x,dy,6,(uint32_t)ACC); else cv.drawCircle(x,dy,6,(uint32_t)MID); }
  string w=waitText(); text(F_S,cx,TALL?108:146,w.empty()?padSay:w,ACC,C); if(TALL)button(15,273,66,42,"Cancel",ID_SHUT); else button(16,192,100,40,"Cancel",ID_SHUT);
  for(int i=0;i<12;i++){ if(i==9)continue; const int kw=TALL?66:57,kh=TALL?42:54; int x=TALL?15+i%3*72:136+i%3*61,y=TALL?129+i/3*48:6+i/3*58,d=i==10?0:i+1,id=i==11?(int)K_DEL:KEY+100+'0'+d; bool h=held==id; box(x,y,kw,kh,12,h?INK:SOFT); text(F_B,x+kw/2,y+(kh-22)/2,i==11?"<":string(1,'0'+d),h?BG:w.empty()?INK:MID,C); hit(x-2,y-2,kw+4,kh+4,id); } }
static void actPad(int id){ if(id==ID_SHUT){ padOpen(0); return; } if(!waitText().empty())return; if(id==K_DEL){ if(!code_.empty())code_.pop_back(); return; } int d=id-KEY-100-'0'; if(d<0||d>9)return; padSay=""; code_+=(char)('0'+d); if(code_.size()<4)return; string c=code_; code_="";
  if(pad==P_NEW){ padOpen(P_AGAIN); code1=c; } else if(pad==P_AGAIN){ if(c==code1){ S.salt=newSalt(); S.pin=pinHash(c); S.miss=0; saveSettings(); padOpen(0); toast("Passcode is on"); } else { padOpen(P_NEW); padSay="Not the same"; } }
  else if(pinHash(c)==S.pin){ if(S.miss){ S.miss=0; saveSettings(); } padWait=0; if(pad==P_OPEN)unlock(); else { padOpen(0); page=3; scroll=0; } } else { S.miss++; saveSettings(); setWait(); padSay="Wrong passcode"; } }

/* ---------- the island: a pill at the top that grows for whatever is going on ---------- */
struct Isle{ int kind=0,w=44,h=18; string t; float part=-1; }; static Isle isle; enum{I_IDLE,I_NONE,I_SAY,I_TIMER,I_SNOOZE,I_WATCH,I_SOON};
static float isW=44,isH=18,fromW=44,fromH=18; static uint32_t isAt=0,frameAt=0; static bool top=false,grown=true;
static bool saying(){ return toastEnd&&(int32_t)(toastEnd-millis())>0; }
static string tiny(int64_t ms){ int64_t s=(ms+999)/1000; char b[24]; if(s<3600)return mmss(ms,false); snprintf(b,sizeof b,"%dh%02d",(int)(s/3600),(int)(s/60%60)); return b; }
static int live(float&part,string&t){ part=-1; if((tEnd||tLeft)&&!(app==CLOCK&&ctab==2)){ int64_t l=timeLeft(); part=tAll>0?std::min(1.f,(float)l/tAll):0; t=tiny(l); return I_TIMER; } if(snooze){ int64_t l=std::max<int64_t>(0,snooze-now64()); part=l/300000.f; t=tiny(l); return I_SNOOZE; } if(swRun&&!(app==CLOCK&&ctab==3)){ t=tiny(swAcc+now64()-swRun-999); return I_WATCH; }
  if(S.alarmOn&&timeOk()&&!(app==CLOCK&&ctab==1)){ time_t v=time(nullptr); struct tm g; localtime_r(&v,&g); int m=(S.alarm-g.tm_hour*60-g.tm_min+1440)%1440; if(m>0&&m<=60){ part=m/60.f; t=hhmm(S.alarm); return I_SOON; } } return I_IDLE; }
static struct Ui{ bool on=false,quit=false,typing=false,shown=false; int next=-1,got=-1; string name,big,text,ask,in; vector<string> keys; } ui; // the screen a store app draws on
static string wTitle; static bool wKb=false,wBusy=false; static string title(){ return ui.on&&app!=LOCK?ui.name:app==EDIT?(editPath.empty()?"New note":baseOf(editPath)):app==SET&&page?(page==3?"Passcode":"Wi-Fi"):app==WEB&&!wTitle.empty()&&!wKb&&!wBusy?wTitle:NAMES[app]; }
static const int CARDH=TALL?134:88,PK=TALL?88:42; static const Font&sayFont(){ return TALL&&tw(F_M,toastText)>W-40?F_S:F_M; }
static void aimIsle(){ Isle n; bool bare=(app==HOME&&!ui.on)||app==LOCK||panel; if(pad){ n.kind=I_NONE; n.w=n.h=0; } else if(saying()){ n.kind=I_SAY; const Font&f=sayFont(); n.t=fitTo(f,toastText,W-40); n.w=tw(f,n.t)+28; n.h=28; } else { n.kind=live(n.part,n.t); if(cardAt){ n.w=W-16; n.h=CARDH; } else if(n.kind!=I_IDLE){ n.w=tw(F_M,n.t)+(n.kind==I_WATCH?22:38); n.h=24; } else if(!TALL&&!bare&&app!=WEB&&tw(F_B,title())>114){ n.kind=I_NONE; n.w=n.h=0; } }
  titleW=TALL||n.kind==I_NONE?W-90:n.kind==I_SAY||cardAt?114:W/2-n.w/2-20; if(n.w!=isle.w||n.h!=isle.h){ if(abs(n.w-isle.w)<14&&n.h==isle.h){ isW=fromW=n.w; } else { fromW=isW; fromH=isH; isAt=frameAt; grown=false; } } isle=n;
  float p=grown?1:std::min(1.f,(frameAt-isAt)/240.f); if(p>=1){ grown=true; fromW=isW=n.w; fromH=isH=n.h; } else { float e=1-(1-p)*(1-p)*(1-p); isW=fromW+(n.w-fromW)*e; isH=fromH+(n.h-fromH)*e; } }
static void snapIsle(){ isAt=frameAt=0; grown=true; } // for a message right before something slow
static void ringDot(int x,int y,float part,Col c){ for(int j=-7;j<=7;j++)for(int i=-7;i<=7;i++){ float d=1.9f-fabsf(sqrtf(i*i+j*j)-5.2f); if(d<=0)continue; float a=atan2f(i,-j)/6.2831853f; if(a<0)a+=1; dot(x+i,y+j,(int)(std::min(1.f,d)*15),a<part?c:0x666666); } }
static void pillKey(int x,int w,const string&t,int id,bool on=false){ box(x,PK,w,38,10,held==id?0x8A8A8A:on?0xFFFFFF:S.dark?0x4A4A4A:0x3A3A3A); text(F_M,x+w/2,PK+8,t,on?0x111111:0xFFFFFF,C); hit(x-3,PK-6,w+6,50,id); }
static void drawIsle(){ int w=isW,h=isH; if(w<8||h<8)return; int x=(W-w)/2,y=h>28?4:h>=26?2:h>=22?3:6; const Col red=0xFF5A42,grey=0xA0A0A0; box(x,y,w,h,std::min(h/2,18),S.dark?0x2A2A2A:0x111111); if(cardAt){ hits.clear(); hit(0,0,W,H,ID_SHUT); } else if(isle.kind!=I_NONE)hit(std::min(x-8,W/2-34),0,std::max(w+16,68),TALL?30:BAR,isle.kind==I_SAY?ID_SHUT:ID_ISLE);
  if(!grown&&(isle.w>fromW||isle.h>fromH)&&frameAt-isAt<130)return; if(!grown&&h>isle.h+8)return;
  if(!cardAt){ if(isle.kind==I_IDLE)return; if(isle.kind==I_SAY){ const Font&f=sayFont(); text(f,W/2,y+14-f.line/2,isle.t,0xFFFFFF,C); } else if(isle.kind==I_WATCH)text(F_M,W/2,y+2,isle.t,0xFFFFFF,C); else if(isle.kind!=I_NONE){ ringDot(x+15,y+h/2,isle.part,isle.kind==I_TIMER&&tLeft?grey:0xFFFFFF); text(F_M,x+27,y+2,isle.t,0xFFFFFF); } return; }
  bool in=app!=LOCK; int k=isle.kind; string name=k==I_TIMER?tLeft?"Timer paused":"Timer":k==I_SNOOZE?"Alarm, snoozing":k==I_WATCH?"Stopwatch":k==I_SOON?"Next alarm":timeOk()?shortDate("%a %d %b"):"openOS",t=k==I_IDLE?timeOk()?shortDate("%H:%M"):"--:--":isle.t; text(F_S,26,14,name,k==I_IDLE?grey:red); bool wide=t.find('h')!=string::npos; if(wide)t=mmss(k==I_TIMER?timeLeft():swAcc+now64()-swRun-999,false); wide=wide&&!TALL; text(wide?F_B:F_L,24,wide?48:31,t,0xFFFFFF); if(in)hit(8,4,TALL?W-16:140,84,ID_CLOCK);
  if(k==I_TIMER){ pillKey(TALL?18:168,TALL?99:68,tLeft?"Resume":"Pause",ID_A,true); pillKey(TALL?123:241,TALL?99:61,"Cancel",ID_B); } else if(k==I_SNOOZE)pillKey(TALL?18:190,TALL?204:110,"Stop alarm",ID_A,true); else if(k==I_WATCH)pillKey(TALL?18:212,TALL?204:88,"Stop",ID_A,true); else if(k==I_SOON)pillKey(TALL?18:212,TALL?204:88,"Turn off",ID_A); else if(TALL){ pillKey(18,in?99:204,"5 min timer",ID_A,true); if(in)pillKey(123,99,"Lock",ID_B); } else { pillKey(in?156:204,in?80:96,in?"5 min":"5 min timer",ID_A,true); if(in)pillKey(242,58,"Lock",ID_B); } }
static void actIsle(int id){ int k=isle.kind; cardAt=std::max<uint32_t>(1,millis()); if(id==ID_ISLE)return; if(id==ID_CLOCK){ cardAt=0; if(app==LOCK)return; ctab=k==I_TIMER?2:k==I_WATCH?3:k==I_SNOOZE||k==I_SOON?1:0; go(CLOCK); return; }
  if(k==I_TIMER){ if(id==ID_B){ stopTimer(); cardAt=0; } else if(tEnd){ tLeft=std::max<int64_t>(1,tEnd-now64()); tEnd=0; } else { tEnd=now64()+tLeft; tLeft=0; } } else if(k==I_SNOOZE){ snooze=0; cardAt=0; } else if(k==I_WATCH){ swAcc+=now64()-swRun; swRun=0; cardAt=0; } else if(k==I_SOON){ setAlarm(-1); cardAt=0; } else if(id==ID_A)startTimer(300); else { cardAt=0; lock(); } }
static void setLight(){ static int now=-1; int v=torch&&!ringing?255:ringing?std::max(S.bright,200):app==LOCK&&millis()-lockedAt>30000?std::max(12,S.bright/3):S.bright; if(v!=now){ now=v; M5.Display.setBrightness(v); } }

#ifdef LOWMEM
#define EDITCAP 6000
#else
#define EDITCAP 16000
#endif
/* ---------- lists: files, notes ---------- */
static string dir="/home"; static vector<Entry> list_; static string buf; static bool kb=true; static bool editNew=false;
static void loadList(){ list_=listDir(app==NOTES?"/notes":dir); list_.erase(std::remove_if(list_.begin(),list_.end(),[](const Entry&e){ return e.name[0]=='.'; }),list_.end()); }
static void openPic(const string&p);
static void openEdit(const string&p){ struct stat z; if(!p.empty()&&stat(real(p).c_str(),&z)==0&&z.st_size>EDITCAP)throw Oops("That file is too big to edit"); backTo=app==EDIT?HOME:app; editPath=p; buf=p.empty()?"":readFile(p,EDITCAP); kb=p.empty(); kbMode=0; editNew=p.empty(); app=EDIT; scroll=1<<20; dirty=true; }
static void openFile(const string&p){ if(p.size()>4&&p.substr(p.size()-4)==".pic")openPic(p); else openEdit(p); }
static string noteTitle(const string&p){ try{ string s=Shell::trim(readFile(p,120)); s=s.substr(0,s.find('\n')); return s.empty()?"Empty note":s; }catch(Oops&){ return baseOf(p); } }
static vector<string> titles;
static void drawList(){ bool n=app==NOTES; int top=BAR+38; LISTH=H-top; if(n)button(8,BAR+5,104,28,"New note",5000,true); else { button(8,BAR+5,58,28,"Up",5000); text(F_M,76,BAR+9,fitTo(F_M,dir,W-90),MID); }
  cv.drawFastHLine(0,top-1,W,(uint32_t)LINE); clip(0,top,W,LISTH); int y=top-scroll; for(size_t i=0;i<list_.size();i++,y+=40){ if(y<top-40||y>=H)continue; auto&e=list_[i]; string s=n?titles[i]:e.name+(e.dir?"/":""); if(held==(int)i)cv.fillRect(0,y,W,39,(uint32_t)SOFT); text(F_M,14,y+10,fitTo(F_M,s,W-120),INK); if(!n&&!e.dir)text(F_S,W-62,y+12,e.size<1024?std::to_string(e.size)+" B":std::to_string(e.size/1024)+" KB",MID,R); int h1=std::min(H,y+40),h0=std::max(top,y); hit(0,h0,W-54,h1-h0,i); if(dir!="/"||n){ text(F_S,W-14,y+12,"Delete",ACC,R); hit(W-54,h0,54,h1-h0,1000+i); } cv.drawFastHLine(12,y+39,W-24,(uint32_t)LINE); }
  noclip(); scrollMax=std::max(0,(int)list_.size()*40-LISTH); if(list_.empty())text(F_M,W/2,140,n?"No notes yet":"This folder is empty",MID,C); }
static void actList(int id){ bool n=app==NOTES; string base=n?"/notes":dir; if(id==5000){ if(n)openEdit(""); else { dir=dirOf(dir); scroll=0; loadList(); } return; } if(id>=1000){ string p=join(base,list_[id-1000].name); ask="Delete "+(n?titles[id-1000]:list_[id-1000].name)+"?"; askYes=[p]{ removeAll(p); go(app); }; return; } auto e=list_[id]; if(e.dir){ dir=join(dir,e.name); scroll=0; loadList(); } else openFile(join(base,e.name)); }

/* ---------- text editor ---------- */
static vector<string> wrap(const Font&f,const string&s,int w){ vector<string> v; string l; size_t sp=string::npos; int lw=0; for(char c:s){ if(c=='\n'){ v.push_back(l); l="";lw=0;sp=string::npos; continue; } l+=c; if(c==' ')sp=l.size(); lw+=tw(f,string(1,c)); if(lw>w){ size_t k=sp!=string::npos&&sp<l.size()?sp:l.size()-1; v.push_back(l.substr(0,k)); l=l.substr(k); lw=tw(f,l); sp=string::npos; } } v.push_back(l); return v; }
static void saveEdit(){ if(editNew&&!editPath.empty()&&Shell::trim(buf).empty()){ unlink(real(editPath).c_str()); editPath=""; return; } if(editPath.empty()){ if(Shell::trim(buf).empty())return; string s; for(char c:Shell::trim(buf).substr(0,20)){ if(c=='\n')break; s+=isalnum((unsigned char)c)?tolower((unsigned char)c):'-'; } while(!s.empty()&&s.back()=='-')s.pop_back(); if(s.empty())s="note"; string p="/notes/"+s+".txt"; int n=2; while(exists(p))p="/notes/"+s+"-"+std::to_string(n++)+".txt"; editPath=p; } writeFile(editPath,buf); }
static void drawEdit(){ int h=H-BAR-(kb?KBH:0); LISTH=h; auto v=wrap(F_M,buf,W-26); int lh=20; scrollMax=std::max(0,(int)v.size()*lh+10-h); scroll=std::max(0,std::min(scroll,scrollMax)); clip(0,BAR,W,h); int y=BAR+5-scroll; for(size_t i=0;i<v.size();i++,y+=lh)if(y>-lh&&y<H){ int x=text(F_M,12,y,v[i],INK); if(i+1==v.size()&&kb)cv.fillRect(x+1,y+1,2,17,(uint32_t)ACC); } if(buf.empty()&&!kb)text(F_M,12,BAR+5,"Tap to write",MID); noclip(); hit(0,BAR,W,h,1); if(kb)drawKeys("enter"); }
static void actEdit(int id){ if(id==1||id==K_HIDE){ kb=id==1; return; } int k=keyOf(id); if(k<=0)return; if(k==8){ if(!buf.empty())buf.pop_back(); } else if(buf.size()<EDITCAP)buf+=(char)k; scroll=1<<20; }

/* ---------- terminal ---------- */
#ifdef LOWMEM
static const size_t LINES=120;
#else
static const size_t LINES=300;
#endif
static Shell sh; static vector<string> tl; static string line_; static vector<string> hist; static int hi_=0; static bool running=false;
static void termPrint(const string&s){ for(auto&l:wrap(F_T,s.empty()||s.back()!='\n'?s:s.substr(0,s.size()-1),W-16))tl.push_back(l); if(tl.size()>LINES)tl.erase(tl.begin(),tl.end()-LINES); scroll=1<<20; }
static string ps1(){ string c=sh.cwd; if(c.compare(0,5,"/home")==0)c="~"+c.substr(5); return c+" $ "; }
static void draw(bool part=false);
static void drawTerm(){ int h=H-BAR-(kb?KBH:0); LISTH=h; auto in=wrap(F_T,running?"":ps1()+line_,W-18); int lh=15,n=tl.size()+(running?0:in.size()); scrollMax=std::max(0,n*lh+8-h); scroll=std::max(0,std::min(scroll,scrollMax)); clip(0,BAR,W,h); int y=BAR+3-scroll; for(int i=0;i<n;i++,y+=lh){ if(y<=-lh||y>=H)continue; bool t=i>=(int)tl.size(); const string&s=t?in[i-tl.size()]:tl[i]; int x=text(F_T,8,y,s,!t&&s.find(" $ ")!=string::npos&&(s[0]=='~'||s[0]=='/')?MID:INK); if(t&&i==n-1)cv.fillRect(x+1,y+2,7,12,(uint32_t)ACC); } noclip(); hit(0,BAR,W,h,1); if(kb)drawKeys("run");
  if(running)text(F_M,W-44,TB+7,"stop",MID,R); else { button(W-115,TB+3,29,25,"^",2); button(W-84,TB+3,29,25,"v",3); } }
static void openWeb(const string&u,size_t part,int at,bool keep); static void openWeb(const string&u){ openWeb(u,0,0,true); } static void runApp(int i); static void uiEnd();
static size_t outAt=0; static void runLine(const string&l){ termPrint(ps1()+l); outAt=tl.size(); if(Shell::trim(l).empty())return; if(hist.empty()||hist.back()!=l)hist.push_back(l); if(hist.size()>40)hist.erase(hist.begin()); hi_=hist.size(); string out; running=true; draw(false); sh.depth=0; try{ sh.run(l,out); }catch(Oops&e){ out+=string(e.what())+"\n"; }catch(std::exception&){ out+="Not enough memory for that\n"; } running=false; uiEnd(); touched=millis(); if(sh.cleared){ tl.clear(); sh.cleared=false; } if(!out.empty())termPrint(out); theme();
  if(!sh.openReq.empty()){ string r=sh.openReq; sh.openReq=""; if(r=="lock:"){ lock(); return; } if(r.compare(0,4,"web:")==0){ openWeb(typedUrl(r.substr(4))); return; } if(r.compare(0,4,"app:")==0){ string n=r.substr(4); for(auto&c:n)c=tolower((unsigned char)c); for(int i=1;i<=APPS;i++){ string m=NAMES[i]; for(auto&c:m)c=tolower((unsigned char)c); if(m.compare(0,n.size(),n)==0){ go(i); return; } } for(size_t i=0;i<mine.size();i++)if(mine[i].file.compare(0,n.size(),n)==0){ try{ runApp(i); }catch(Oops&e){ termPrint(e.what()); } return; } termPrint("no such app or file"); } else try{ openFile(r); }catch(Oops&e){ termPrint(e.what()); } } }
static void actTerm(int id){ if(id==1||id==K_HIDE){ kb=id==1; scroll=1<<20; return; } if(id==2||id==3){ hi_=std::max(0,std::min((int)hist.size(),hi_+(id==2?-1:1))); line_=hi_<(int)hist.size()?hist[hi_]:""; scroll=1<<20; return; } int k=keyOf(id); if(k<=0)return; scroll=1<<20; if(k==8){ if(!line_.empty())line_.pop_back(); } else if(k==10){ string l=line_; line_=""; runLine(l); } else if(line_.size()<300)line_+=(char)k; }

/* ---------- store apps: a script asks for words, buttons and typing, and this shows them. Works from Terminal too ---------- */
static void show();
static int uiCols(){ int n=ui.keys.size(),c=n<4?std::max(1,n):n==4?2:3; if(TALL)for(auto&k:ui.keys)while(c>1&&tw(F_M,k)>(W-16-(c-1)*6)/c-8)c--; if(n>4&&c<2)c=2; return c; } // fewer in a row when the words are long
static void uiKeys(){ int n=ui.keys.size(); if(!n)return; int cols=uiCols(),rows=(n+cols-1)/cols,h=rows>2?36:42,w=(W-16-(cols-1)*6)/cols; for(int i=0;i<n;i++){ int row=i/cols,x=8+i%cols*(w+6),y=H-6-(rows-row)*(h+6)+6; button(x,y,w,h,fitTo(F_M,ui.keys[i],w-8),i,i==0&&n<4); } }
static void drawUi(){ if(ui.typing){ text(F_M,12,BAR+8,fitTo(F_M,ui.ask,W-24),INK); cv.drawRoundRect(10,BAR+34,W-20,34,8,(uint32_t)LINE); string p=ui.in; while(tw(F_M,p)>W-46)p.erase(0,1); int x=text(F_M,18,BAR+40,p,INK); cv.fillRect(x+1,BAR+41,2,17,(uint32_t)ACC); drawKeys("ok"); return; }
  int n=ui.keys.size(),cols=uiCols(),rows=(n+cols-1)/cols,end=H-6-rows*((rows>2?36:42)+6); auto t=wrap(F_M,ui.text,W-28); while(!t.empty()&&t.back().empty())t.pop_back(); int most=(end-BAR-(ui.big.empty()?8:58))/20; if((int)t.size()>most)t.erase(t.begin(),t.end()-std::max(0,most)); auto fits=[&](const Font&f){ for(unsigned char c:ui.big)if(c<f.first||c>f.last||!f.g[c-f.first].adv)return false; return tw(f,ui.big)<=W-20; }; int bh=ui.big.empty()?0:fits(F_XL)&&end-BAR-(int)t.size()*20>104?92:fits(F_L)?52:28; const Font&f=bh==92?F_XL:bh==52?F_L:F_B; int y=BAR+std::max(2,(end-BAR-bh-(int)t.size()*20)/2); if(bh){ text(f,W/2,bh==92?y-6:bh==52?y-2:y,bh==28?fitTo(F_B,ui.big,W-20):ui.big,INK,C); y+=bh; } for(auto&l:t){ text(F_M,W/2,y,l,MID,C); y+=20; } uiKeys(); }
static void actUi(int id){ if(id==ID_BACK){ ui.quit=true; return; } if(!ui.typing){ if(id>=0&&id<(int)ui.keys.size())ui.got=id; return; } int k=keyOf(id); if(k==8){ if(!ui.in.empty())ui.in.pop_back(); } else if(k==10)ui.got=0; else if(k>0&&ui.in.size()<120)ui.in+=(char)k; }
static void(*pump)()=nullptr; // one look at the fingers and buttons
static void ticks();
static void uiWait(){ ui.got=-1; dirty=true; while(ui.got<0&&!ui.quit&&pump){ pump(); ticks(); show(); } if(ui.quit||!pump)throw Oops("Stopped"); }
static void uiOn(){ if(!ui.on){ ui=Ui(); ui.on=true; ui.name="App"; } ui.shown=true; dirty=true; }
static void uiCmd(const string&c,const vector<string>&a,string&out){ string s; for(size_t i=0;i<a.size();i++)s+=(i?" ":"")+a[i]; uiOn(); if(c=="big")ui.big=s; else if(c=="text"){ ui.text=s; for(size_t i=0;(i=ui.text.find("\\n",i))!=string::npos;)ui.text.replace(i,2,"\n"); } else if(c=="title")ui.name=s; else if(c=="pick"){ if(a.empty()||a.size()>9)throw Oops("usage: pick YES NO, up to 9"); ui.keys=a; uiWait(); out+=ui.keys[ui.got]+"\n"; ui.keys.clear(); } else { ui.ask=s; ui.in=""; ui.typing=true; kbMode=0; uiWait(); ui.typing=false; out+=ui.in+"\n"; } }
static void uiEnd(){ if(!ui.on)return; if(ui.shown&&!ui.quit&&pump){ ui.keys={"Close"}; ui.typing=false; try{ uiWait(); }catch(Oops&){} } int n=ui.next; ui=Ui(); held=-1; dirty=true; if(n>=0)go(n); }
static Shell ap; static void runApp(int i){ if(i<0||i>=(int)mine.size())return; string p="/apps/"+mine[i].file+".app",src=readFile(p,20000),out; if(!isDir("/apps/data"))makeDir("/apps/data"); ap.env.clear(); ap.args.clear(); ap.cwd="/apps/data"; ap.depth=0; ap.openReq=""; ap.cleared=false; ap.stop=sh.stop; ap.roof=sh.roof; ap.room=sh.room; ap.live=[](const string&s){ uiOn(); ui.text+=s; if(ui.text.size()>600)ui.text.erase(0,ui.text.size()-600); }; uiOn(); ui.shown=false; ui.name=mine[i].name; try{ ap.run(src,out); if(!out.empty())ap.live(out); }catch(Oops&e){ if(string(e.what())!="Stopped"){ uiOn(); ui.text=e.what(); } else ui.quit=true; } catch(std::exception&){ uiOn(); ui.text="Not enough memory for that"; } theme(); uiEnd(); touched=millis(); }

/* ---------- app store ---------- */
static const char*SHOP="https://openosflasher.github.io/apps/"; struct Item{ string file,name,about; int ver; }; static vector<Item> shop; static string shopSay;
static int have(const string&f){ for(size_t i=0;i<mine.size();i++)if(mine[i].file==f)return i; return -1; }
static bool plainName(const string&s){ if(s.empty()||s.size()>20)return false; for(unsigned char c:s)if(!isalnum(c)&&c!='-')return false; return true; }
static void loadShop(){ vector<Item> v; shopSay=""; if(!wifiUp())shopSay="Join Wi-Fi in Settings to see more apps"; else { toast("Loading apps...",15000); snapIsle(); draw(); try{ for(auto&l:linesOf(httpGet(string(SHOP)+"index.txt",6000))){ vector<string> p; size_t i=0; while(true){ auto j=l.find('|',i); p.push_back(Shell::trim(l.substr(i,j==string::npos?j:j-i))); if(j==string::npos)break; i=j+1; } if(p.size()==4&&plainName(p[0])&&atoi(p[1].c_str())>0&&v.size()<40)v.push_back({p[0],p[2],p[3],atoi(p[1].c_str())}); } if(v.empty())shopSay="The store did not answer. Try again later"; }catch(Oops&){ shopSay="Could not reach the store"; } toastEnd=0; } for(auto&m:mine){ bool in=false; for(auto&s:v)in|=s.file==m.file; if(!in)v.push_back({m.file,m.name,"On this device",m.ver}); } shop=v; }
static void drawShop(){ LISTH=H-BAR; clip(0,BAR,W,LISTH); int y=BAR-scroll; if(!shopSay.empty()){ text(F_S,14,y+8,shopSay,ACC); y+=32; } int h0=y; for(size_t i=0;i<shop.size();i++,y+=52){ if(y<BAR-52||y>=H)continue; auto&s=shop[i]; int k=have(s.file); bool up=k>=0&&mine[k].ver<s.ver; text(F_M,14,y+6,fitTo(F_M,s.name,W-190+(TALL?90:0)),INK); text(F_S,14,y+28,TALL&&k>=0?"":fitTo(F_S,s.about,k>=0?160:W-98),MID); int a=std::max(BAR,y),b=std::min(H,y+52); box(W-78,y+9,68,34,17,held==(int)i?LINE:k>=0&&!up?SOFT:INK); text(F_M,W-44,y+16,k<0?"Get":up?"Update":"Open",k>=0&&!up?INK:BG,C); if(b>a){ hit(W-86,a,86,b-a,i); if(k>=0&&TALL){ text(F_S,14,y+28,"Delete",ACC); hit(0,a,90,b-a,1000+i); } else if(k>=0){ text(F_S,W-90,y+18,"Delete",ACC,R); hit(W-140,a,54,b-a,1000+i); } } cv.drawFastHLine(12,y+51,W-24,(uint32_t)LINE); }
  noclip(); if(shop.empty()&&shopSay.empty())text(F_M,W/2,130,"No apps yet",MID,C); scrollMax=std::max(0,(int)shop.size()*52+(shopSay.empty()?0:32)-LISTH); (void)h0; }
static void actShop(int id){ if(id>=1000){ Item s=shop[id-1000]; ask="Delete "+s.name+"?"; askYes=[s]{ removeAll("/apps/"+s.file+".app"); loadMine(); scroll=0; if(s.about=="On this device")loadShop(); }; return; } Item s=shop[id]; int k=have(s.file); if(k>=0&&mine[k].ver>=s.ver){ runApp(k); return; } if(k<0&&mine.size()>=31)throw Oops("That is enough apps for this board"); toast("Getting "+s.name+"...",15000); snapIsle(); draw(); string t=httpGet(string(SHOP)+s.file+".app",20001); if(t.size()>20000||t.compare(0,2,"# "))throw Oops("That app did not arrive in one piece"); if(t.find("\n# end")==string::npos)throw Oops("That app did not arrive in one piece"); try{ writeFile("/apps/"+s.file+".new",t); }catch(Oops&){ unlink(real("/apps/"+s.file+".new").c_str()); throw; } unlink(real("/apps/"+s.file+".app").c_str()); if(rename(real("/apps/"+s.file+".new").c_str(),real("/apps/"+s.file+".app").c_str()))throw Oops("Could not save the app"); loadMine(); toast(s.name+(k<0?" is on the home screen":" is up to date")); }

/* ---------- browser ---------- */
struct Ln{ uint32_t a; uint16_t n; int16_t link; bool head; }; static vector<Ln> wl; static string wText,wUrl,wIn; static vector<string> wLinks; static bool wMore=false; static size_t wPart=0; struct Been{ string url; size_t part; int scroll; }; static vector<Been> been;
static const char*MARKS[][2]={{"Wikipedia","https://en.m.wikipedia.org/wiki/Special:Random"},{"Text news","https://text.npr.org/"},{"Tech news","https://news.ycombinator.com/"},{"openOS","https://openosflasher.github.io/"}};
static void layWeb(){ wl.clear(); int lk=-1,w=0; bool hd=false; size_t a=0,sp=0; Ln at={0,0,-1,false}; int slk=-1; bool shd=false; const string&s=wText; for(size_t i=0;i<=s.size();i++){ unsigned char c=i<s.size()?s[i]:'\n'; if(c==1&&i+2<s.size()){ lk=(s[i+1]-33)*90+s[i+2]-33; i+=2; continue; } if(c==2){ lk=-1; continue; } if(c==3||c==4){ hd=c==3; continue; } if(c=='\n'){ at.n=i-a; wl.push_back(at); a=i+1; w=0; sp=0; at={(uint32_t)a,0,(int16_t)lk,hd}; continue; } const Font&f=hd?F_B:F_M; if(c>=f.first&&c<=f.last)w+=f.g[c-f.first].adv; if(c==' '){ sp=i; slk=lk; shd=hd; } if(w>W-24){ if(sp>a){ i=sp; lk=slk; hd=shd; at.n=sp-a; a=sp+1; } else { at.n=i-a; a=i; i--; } wl.push_back(at); w=0; sp=0; at={(uint32_t)a,0,(int16_t)lk,hd}; } } }
static void freePic();
static void openWeb(const string&u,size_t part,int at=0,bool keep=true){ if(u.empty())return; if(app!=WEB)go(WEB); if(keep&&!wUrl.empty()){ been.push_back({wUrl,wPart,scroll}); if(been.size()>12)been.erase(been.begin()); } freePic(); wKb=false; wUrl=u; wPart=part; wl.clear(); wl.shrink_to_fit(); wText=string(); wLinks=vector<string>(); wTitle=""; wMore=false; scroll=0; wBusy=true; dirty=true; cardAt=0; toastEnd=0; draw(); string kind; Html h; h.skip=part*WEBTEXT; bool first=true; string bad;
  try{ httpStream(u,[&](const char*b,int n){ if(first){ first=false; string k=Html::low(kind); if(k.find("html")==string::npos&&!k.empty()){ if(k.compare(0,5,"text/")&&k.find("json")==string::npos&&k.find("xml")==string::npos)throw Oops("this is not a page of text ("+k.substr(0,30)+")"); h.plain=k.find("xml")==string::npos; } } if(sh.stop())throw Oops("Stopped"); return h.feed(b,n); },wUrl,kind); }catch(Oops&e){ if(h.out.empty())bad=e.what(); }catch(std::exception&){ if(h.out.empty())bad="not enough memory for this page"; }
  wBusy=false; if(!bad.empty()){ wText=string("\3Could not open this page\4\n\n")+bad; } else { h.finish(); wText.swap(h.out); wLinks.swap(h.links); wTitle=Shell::trim(h.title); wMore=h.full; if(wText.empty())wText="There is no text on this page. It may need a bigger browser."; } h=Html(); wText.shrink_to_fit(); try{ layWeb(); }catch(std::exception&){ wl.clear(); wText=string(); toast("Not enough memory for this page"); } int all=wl.size()*21+(wMore?52:12)-(H-BAR-36); scroll=std::max(0,std::min(at,all)); touched=millis(); dirty=true; }
static void drawWeb(){ int top=BAR+36; button(8,BAR+4,34,28,"<",300); box(48,BAR+4,W-56,28,8,SOFT); string u=wKb?wIn:wUrl; if(!wKb&&u.compare(0,8,"https://")==0)u=u.substr(8); if(wKb){ while(tw(F_M,u)>W-84)u.erase(0,1); int x=text(F_M,58,BAR+7,u,INK); cv.fillRect(x+1,BAR+9,2,17,(uint32_t)ACC); } else text(F_M,58,BAR+7,u.empty()?TALL?"Search or address":"Search or type an address":fitTo(F_M,u,W-78),u.empty()?MID:INK); hit(46,BAR,W-46,36,301); cv.drawFastHLine(0,top-1,W,(uint32_t)LINE);
  if(wKb){ text(F_S,W/2,top+16,"Pages show as text and links.",MID,C); drawKeys("go"); scrollMax=0; return; } if(wBusy){ text(F_M,W/2,H/2,"Loading...",MID,C); text(F_S,W/2,H/2+26,"Tap the x to stop",MID,C); return; } if(wUrl.empty()){ for(int i=0;i<4;i++)button(8+i%2*(W/2-5),top+14+i/2*52,W/2-11,44,MARKS[i][0],310+i); text(F_S,W/2,top+128,wifiUp()?TALL?"Pages show as text and links.":"Pages show as text and links, without pictures.":"Join Wi-Fi in Settings first.",MID,C); scrollMax=0; return; }
  LISTH=H-top; clip(0,top,W,LISTH); scrollMax=std::max(0,(int)wl.size()*21+(wMore?52:12)-LISTH); int y=top+4-scroll; for(auto&l:wl){ if(y>-21+top&&y<H&&l.n){ int x=12,lk=l.link; bool hd=l.head; string seg; auto flush=[&]{ if(seg.empty())return; int x1=text(hd?F_B:F_M,x,y,seg,lk>=0?ACC:INK); if(lk>=0){ cv.drawFastHLine(x,y+18,x1-x,(uint32_t)(held==1000+lk?ACC:LINE)); int a=std::max(top,y-1),b=std::min(H,y+21); if(b>a)hit(x-3,a,x1-x+6,b-a,1000+lk); } x=x1; seg=""; }; for(int i=0;i<l.n;i++){ unsigned char c=wText[l.a+i]; if(c==1){ flush(); lk=(wText[l.a+i+1]-33)*90+wText[l.a+i+2]-33; i+=2; } else if(c==2){ flush(); lk=-1; } else if(c==3||c==4){ flush(); hd=c==3; } else seg+=(char)c; } flush(); } y+=21; } if(wMore&&y<H){ int a=std::max(top,y+6),b=std::min(H,y+42); button(60,y+6,W-120,36,"Next part",302); hits.pop_back(); if(b>a)hit(60,a,W-120,b-a,302); } noclip(); }
static void actWeb(int id){ if(id==300){ if(wKb){ wKb=false; return; } if(been.empty()){ wUrl=""; wl.clear(); wText=""; wLinks.clear(); scroll=0; return; } Been b=been.back(); been.pop_back(); openWeb(b.url,b.part,b.scroll,false); return; } if(id==301){ if(!wKb){ wKb=true; wIn=""; kbMode=0; } return; } if(id==302){ openWeb(wUrl,wPart+1); return; } if(id>=310&&id<314){ openWeb(MARKS[id-310][1]); return; } if(id>=1000&&id<1000+(int)wLinks.size()){ string u=realLink(urlJoin(wUrl,wLinks[id-1000])); if(u.empty())throw Oops("This link needs another app"); openWeb(u); return; }
  if(id==K_HIDE){ wKb=false; return; } int k=keyOf(id); if(k==8){ if(!wIn.empty())wIn.pop_back(); } else if(k==10){ string u=typedUrl(wIn); wKb=false; openWeb(u); } else if(k>0&&wIn.size()<200)wIn+=(char)k; }

/* ---------- paint ---------- */
#ifndef LOWMEM
static M5Canvas pic;
#endif
static string picPath; static bool picUsed=false; static int pc=0,ps_=1,px_=-1,py_=-1; static const Col PC[]={0x111111,0xE5341D,0xF5A623,0x2F9E5B,0x2F6FE0,0x8A4FD0,0xFFFFFF}; static const int FOOT=TALL?66:34,PW=W,PH=H-BAR-FOOT; static const char*PICMARK=TALL?"OP2":"OP1"; // a picture only fits the way up it was drawn
#ifdef LOWMEM // seven colours fit in half a byte per dot
static uint8_t*bits=nullptr; static uint8_t C8(Col c){ return (c>>16&0xE0)|(c>>11&0x1C)|(c>>6&3); }
static bool needPic(){ if(bits)return true; bits=(uint8_t*)malloc(PW*PH/2); if(!bits)return false; memset(bits,0x66,PW*PH/2); return true; }
static void wipePic(){ if(bits)memset(bits,0x66,PW*PH/2); }
static int at(int i){ return i&1?bits[i>>1]&15:bits[i>>1]>>4; } static void put(int i,int v){ uint8_t&b=bits[i>>1]; b=i&1?(b&0xF0)|v:(b&15)|v<<4; }
static void savePic(){ if(!picUsed||!bits)return; if(picPath.empty()){ int n=1; do picPath="/pictures/picture-"+std::to_string(n++)+".pic"; while(exists(picPath)); } FILE*f=fopen(real(picPath).c_str(),"wb"); if(!f)throw Oops("can't save the picture"); bool ok=fwrite(PICMARK,1,3,f)==3; int n=PW*PH; for(int i=0;i<n;){ int k=1,v=at(i); while(i+k<n&&k<255&&at(i+k)==v)k++; uint8_t b[2]={(uint8_t)k,C8(PC[v])}; ok&=fwrite(b,1,2,f)==2; i+=k; } if(fclose(f)||!ok)throw Oops("the disk is full"); picUsed=false; }
static void freePic(){ if(bits){ try{ savePic(); }catch(Oops&){ return; } free(bits); bits=nullptr; } } // the browser needs the room. Paint loads the picture again
static void openPic(const string&p){ if(!needPic())throw Oops("Not enough memory for Paint"); FILE*f=fopen(real(p).c_str(),"rb"); char h[3]; if(!f||fread(h,1,3,f)!=3||memcmp(h,PICMARK,3)){ if(f)fclose(f); throw Oops("that is not a picture"); } wipePic(); uint8_t b[2]; int o=0,n=PW*PH; while(o<n&&fread(b,1,2,f)==2){ int v=6; for(int i=0;i<7;i++)if(C8(PC[i])==b[1])v=i; for(int k=b[0];k--&&o<n;)put(o++,v); } fclose(f); picPath=p; picUsed=false; app=PAINT; dirty=true; }
static void showPic(){ uint16_t pal[7]; for(int i=0;i<7;i++){ Col c=PC[i]; pal[i]=__builtin_bswap16((c>>19&31)<<11|(c>>10&63)<<5|(c>>3&31)); } uint16_t*d=(uint16_t*)cv.getBuffer(); for(int y=std::max(BAR,cv.oy);y<std::min(BAR+PH,cv.oy+BAND);y++)for(int x=0;x<W;x++)d[(y-cv.oy)*W+x]=pal[std::min(6,at((y-BAR)*PW+x))]; }
static void blob(int X,int Y,int r){ for(int y=std::max(0,Y-r);y<=std::min(PH-1,Y+r);y++)for(int x=std::max(0,X-r);x<=std::min(PW-1,X+r);x++)if((x-X)*(x-X)+(y-Y)*(y-Y)<=r*r+r/2)put(y*PW+x,pc); }
#else
static bool needPic(){ if(pic.getBuffer())return true; pic.setPsram(true); pic.setColorDepth(8); if(!pic.createSprite(PW,PH))return false; pic.fillScreen((uint32_t)0xFFFFFFu); return true; }
static void savePic(){ if(!picUsed)return; if(picPath.empty()){ int n=1; do picPath="/pictures/picture-"+std::to_string(n++)+".pic"; while(exists(picPath)); } string s=PICMARK; uint8_t*b=(uint8_t*)pic.getBuffer(); int n=PW*PH; for(int i=0;i<n;){ int k=1; while(i+k<n&&k<255&&b[i+k]==b[i])k++; s+=(char)k; s+=(char)b[i]; i+=k; } writeFile(picPath,s); picUsed=false; }
static void freePic(){}
static void openPic(const string&p){ if(!needPic())throw Oops("Not enough memory for Paint"); string s=readFile(p,200000); if(s.compare(0,3,PICMARK))throw Oops("that is not a picture"); uint8_t*b=(uint8_t*)pic.getBuffer(); int o=0,n=PW*PH; for(size_t i=3;i+1<s.size();i+=2)for(int k=(uint8_t)s[i];k--&&o<n;)b[o++]=s[i+1]; picPath=p; picUsed=false; app=PAINT; dirty=true; }
static void showPic(){ pic.pushSprite(&cv,0,BAR); } static void wipePic(){ pic.fillScreen((uint32_t)0xFFFFFFu); } static void blob(int x,int y,int r){ pic.fillCircle(x,y,r,(uint32_t)PC[pc]); }
#endif
static void drawPaint(){ int y=H-FOOT; if(!needPic()){ text(F_M,W/2,110,"Not enough memory for Paint",MID,C); return; } showPic(); cv.drawFastHLine(0,y-1,W,(uint32_t)LINE); for(int i=0;i<7;i++){ const int p=TALL?33:27; int x=(TALL?21:16)+i*p; cv.fillSmoothCircle(x,y+17,10,(uint32_t)PC[i]); cv.drawCircle(x,y+17,10,(uint32_t)LINE); if(pc==i){ cv.drawCircle(x,y+17,12,(uint32_t)ACC); cv.drawCircle(x,y+17,13,(uint32_t)ACC); } hit(x-p/2,y,p,34,i); } for(int i=0;i<3;i++){ const int p=TALL?33:22,z=TALL?y+32:y; int x=(TALL?21:206)+i*p; cv.fillSmoothCircle(x,z+17,2+i*3,(uint32_t)(ps_==i?ACC:MID)); hit(x-p/2,z,p,34,10+i); } button(W-54-(TALL?6:0),y+(TALL?34:4),TALL?56:50,27,"New",20); }
static void actPaint(int id){ if(id<7)pc=id; else if(id<13)ps_=id-10; else { try{ savePic(); }catch(Oops&e){ toast(e.what()); return; } picPath=""; wipePic(); } }
static void stroke(int x,int y){ if(!needPic())return; y-=BAR; int r=1+ps_*3; if(px_<0){ px_=x;py_=y; } int n=std::max(1,std::max(abs(x-px_),abs(y-py_))); for(int i=0;i<=n;i++)blob(px_+(x-px_)*i/n,py_+(y-py_)*i/n,r); px_=x;py_=y; picUsed=true; dirty=true; }

/* ---------- chess ---------- */
static Chess*ck=nullptr; static int lev=1,csel=-1,cst=0; static bool cBusy=false; static string cOld; static vector<int> cTo; static const char*LEV[]={"Easy","Normal","Hard","2 players"}, *CSAVE="/home/.chess"; // cOld is the game before New, so Undo can bring it back
static const int SQ=TALL?28:26,CX=TALL?8:0,CY=TALL?BAR+3:BAR;
static uint32_t chessRnd(){ return (uint32_t)random(0x7fffffff); }
static void chessSave(){ try{ writeFile(CSAVE,std::to_string(lev)+ck->log); }catch(Oops&){} }
static void chessTurn(){ csel=-1; cTo.clear(); cst=ck->state(); if(!cst&&lev<3&&ck->side<0){ cBusy=true; toastEnd=0; draw(); Chess::Mv m{}; try{ ck->clock=[]{ return (uint32_t)millis(); }; m=ck->think(lev,chessRnd,1500); }catch(std::exception&){ m=ck->moves()[0]; } cBusy=false; ck->move(m.a,m.b); cst=ck->state(); beep(900,20); } chessSave(); dirty=true; }
static void chessOpen(){ csel=-1; cTo.clear(); if(ck)return; ck=new Chess; string s; try{ if(exists(CSAVE))s=readFile(CSAVE,6000); }catch(Oops&){} if(!s.empty()&&s[0]>='0'&&s[0]<'4')lev=s[0]-'0'; if(s.size()>1&&!ck->load(s.substr(1)))ck->reset(); cst=ck->state(); if(!cst&&lev<3&&ck->side<0)chessTurn(); }
static string chessSay(){ static const char*D[]={"","","Draw: no moves left","Draw: same 3 times","Draw: 50 quiet moves","Draw: too few pieces"}; bool w=ck->side>0; if(cBusy)return "Thinking..."; if(cst==Chess::MATE)return lev==3?w?"Mate, Black won":"Mate, White won":w?"Checkmate, you lost":"Checkmate, you won"; if(cst)return D[cst]; return string(lev==3?w?"White to move":"Black to move":"Your move")+(ck->check()?", check":""); }
static void drawChess(){ if(!ck)return; int la=-1,lb=-1; auto&g=ck->log; if(g.size()>3){ const char*p=g.data()+g.size()-4; la=(p[1]-'1')*16+p[0]-'a'; lb=(p[3]-'1')*16+p[2]-'a'; } const int bad=cst==Chess::MATE||(!cBusy&&ck->check())?ck->king[ck->side<0]:-1;
  for(int i=0;i<64;i++){ int f=i&7,r=i>>3,s=r*16+f,x=CX+f*SQ,y=CY+(7-r)*SQ,p=ck->q[s]; bool lt=(f+r)&1,on=s==la||s==lb; cv.fillRect(x,y,SQ,SQ,(uint32_t)(s==csel||s==bad?0xE5341D:on?lt?0xF2C4BB:0xD99B8F:lt?0xE6E6E6:0xA6A6A6)); const int o=(SQ-24)/2,k=abs(p); if(p){ shade(PIECE[0][k],x+o,y+o,24,24,p>0?0xFFFFFF:0xEEEEEE); shade(PIECE[p>0?1:2][k],x+o,y+o,24,24,0x111111); }
    if(std::find(cTo.begin(),cTo.end(),s)!=cTo.end()){ if(p){ const uint32_t c=0xE5341D; cv.fillRect(x,y,SQ,3,c); cv.fillRect(x,y+SQ-3,SQ,3,c); cv.fillRect(x,y,3,SQ,c); cv.fillRect(x+SQ-3,y,3,SQ,c); } else cv.fillSmoothCircle(x+SQ/2,y+SQ/2,4,(uint32_t)0xE5341D); } hit(x,y,SQ,SQ,s); }
  const bool any=!g.empty()||!cOld.empty(); if(TALL){ text(F_S,CX,H-22,fitTo(F_S,chessSay(),W-CX-104),cst||bad>=0?ACC:INK); button(W-98,H-31,90,28,LEV[lev],202); button(W-162,TB+3,50,25,"New",200); button(W-108,TB+3,50,25,"Undo",201,false,any?0:MID); }
  else { int y=BAR+8; for(auto&l:wrap(F_M,chessSay(),98)){ text(F_M,216,y,l,cst||bad>=0?ACC:INK); y+=20; } button(214,H-114,100,34,LEV[lev],202); button(214,H-76,100,34,"Undo",201,false,any?0:MID); button(214,H-38,100,34,"New",200); } }
static void actChess(int id){ if(!ck)return; if(id==200){ if(!ck->log.empty())cOld=ck->log; ck->reset(); chessTurn(); return; } if(id==202){ lev=(lev+1)%4; chessTurn(); return; }
  if(id==201){ if(ck->log.empty()){ if(cOld.empty())return; ck->load(cOld); cOld=""; } else ck->undo(lev<3&&ck->side>0?2:1); chessTurn(); return; } if(id<0||id>119||id&0x88||cst)return;
  if(std::find(cTo.begin(),cTo.end(),id)!=cTo.end()){ if(ck->move(csel,id)){ cOld=""; beep(700,20); chessTurn(); } return; } bool again=id==csel; csel=-1; cTo.clear(); if(!again&&ck->q[id]*ck->side>0){ csel=id; for(auto&m:ck->moves())if(m.a==id)cTo.push_back(m.b); } }

#ifdef LOWMEM
static void strips(void(*f)(),int to=H);
static void lookPage(){ noclip(); cv.fillScreen((uint32_t)0xFFFFFF); text(F_B,W/2,10,"Does this look right?",0x111111,C); text(TALL?F_S:F_M,W/2,36,"White background, red then blue square",0x111111,C); cv.fillRect(W/2-60,66,50,50,(uint32_t)0xE5341D); cv.fillRect(W/2+10,66,50,50,(uint32_t)0x2F6FE0);
      const char*T[]={"Wrong colours","Text is backwards","Looks right"}; for(int i=0;i<3;i++){ box(W/2-(TALL?100:120),126+i*37,TALL?200:240,33,8,i==2?0x111111:0xE4E4E4); text(F_M,W/2,132+i*37,T[i],i==2?0xFFFFFF:0x111111,C); } }
#endif
#ifdef CYD
/* ---------- first start on a yellow display: touch points, then colours ---------- */
static const char*say1,*say2;
static void note(const char*a,const char*b){ say1=a; say2=b; strips([]{ noclip(); cv.fillScreen((uint32_t)0xFFFFFF); text(F_B,W/2,90,say1,0x111111,C); text(TALL?F_S:F_M,W/2,120,say2,0x6A6A6A,C); }); }
static void waitUp(){ for(int i=0;i<12;){ uint16_t x,y; i=M5.Display.getTouch(&x,&y)?0:i+1; delay(10); } }
static void touchSetup(){ if(M5.Display.cap)return; note("Tap each corner arrow","Use the stylus, and tap the very tip"); delay(2600); M5.Display.fillScreen((uint32_t)0xFFFFFFu); M5.Display.calibrateTouch(M5.Display.cal,(uint32_t)0x111111u,(uint32_t)0xFFFFFFu,18); M5.Display.setRotation(TALL?0:1); waitUp(); }
static void screenSetup(){ auto&D=M5.Display; D.setBrightness(200); touchSetup(); bool turned=false; while(true){
    strips(lookPage);
    uint16_t x=0,y=0; while(!D.getTouch(&x,&y))delay(10); delay(30); D.getTouch(&x,&y); waitUp(); if(y<124||y>=126+3*37)continue; int b=(y-126)/37;
    if(b<=0)D.nextLook(); else if(b==1){ D.look^=4; turned=true; } else break; D.applyLook(); if(b==1)touchSetup(); }
  (void)turned; D.save(); D.setBrightness(S.bright); dirty=true; }
#endif
/* ---------- settings ---------- */
static vector<string> nets; static string ssid_,pass_; // pages: 0 main, 1 networks, 2 password, 3 passcode
static void row(int y,const string&a,const string&b,int id){ if(held==id)cv.fillRect(0,y,W,40,(uint32_t)SOFT); text(F_M,14,y+10,a,INK); const Font&f=TALL&&tw(F_M,b)>W-40-tw(F_M,a)?F_S:F_M; text(f,W-14,y+10+(&f==&F_S?2:0),fitTo(f,b,TALL?W-40-tw(F_M,a):170),MID,R); cv.drawFastHLine(12,y+40,W-24,(uint32_t)LINE); int a0=std::max(y,BAR),a1=std::min(y+41,H); if(a1>a0)hit(0,a0,W,a1-a0,id); }
static string tzName(){ char b[16]; int m=abs(S.tz); snprintf(b,sizeof b,"UTC%c%d:%02d",S.tz<0?'-':'+',m/60,m%60); return b; }
static void step(int y,const string&a,const string&b,int id){ text(F_M,14,y+10,a,INK); const Font&f=TALL&&tw(F_M,b)>66?F_S:F_M; const int bw=TALL?34:44; text(f,TALL?165:218,y+10+(&f==&F_S?2:0),b,MID,C); for(int i=0;i<2;i++){ int x=TALL?i?W-38:95:i?262:132,a0=std::max(y,BAR),a1=std::min(y+41,H); box(x,y+5,bw,30,8,held==id+i?LINE:SOFT); text(F_M,x+bw/2,y+10,i?"+":"-",INK,C); if(a1>a0)hit(x-4,a0,bw+10,a1-a0,id+i); } cv.drawFastHLine(12,y+40,W-24,(uint32_t)LINE); }
static void drawSet(){ LISTH=H-BAR; if(page==2){ text(F_M,12,BAR+6,fitTo(F_M,"Password for "+ssid_,W-24),INK); cv.drawRoundRect(10,BAR+32,W-20,32,8,(uint32_t)LINE); string p=pass_; while(tw(F_M,p)>W-46)p.erase(0,1); int x=text(F_M,18,BAR+38,p,INK); cv.fillRect(x+1,BAR+39,2,17,(uint32_t)ACC); drawKeys("join"); return; }
  clip(0,BAR,W,LISTH); int y=BAR-scroll; if(page==1){ for(size_t i=0;i<nets.size();i++,y+=41)row(y,nets[i],nets[i]==S.ssid&&wifiUp()?"On":"",100+i); if(nets.empty())text(F_M,W/2,110,"No networks found",MID,C); scrollMax=std::max(0,(int)nets.size()*41-LISTH); noclip(); return; }
  if(page==3){ row(y,"Change passcode","",0); row(y+41,"Turn off passcode","",1); scrollMax=0; noclip(); return; }
  row(y,"Theme",S.dark?"Dark":"Light",0); y+=41; step(y,"Brightness",std::to_string(S.bright*100/255)+"%",1); y+=41; row(y,"Sound",S.sound?"On":"Off",3); y+=41; row(y,"Wi-Fi",wifiUp()?S.ssid:"Not connected",4); y+=41; step(y,"Time zone",tzName(),5); y+=41; step(y,"Hour",timeOk()?shortDate("%H"):"--",7); y+=41; step(y,"Minute",timeOk()?shortDate("%M"):"--",9); y+=41; row(y,"Disk",std::to_string(diskUsed()/1024)+" of "+std::to_string(diskAll()/1024)+" KB",11); y+=41; row(y,"Lock screen",S.lock?"After "+std::to_string(S.lock)+" min":"Never",13); y+=41; row(y,"Passcode",S.pin.empty()?"Off":"On",14); y+=41; row(y,"About","openOS 1.2",11); int rows=11;
#ifdef CYD
  y+=41; row(y,"Screen setup","Touch and colours",12); rows++;
#endif
  noclip(); scrollMax=rows*41-LISTH; }
static void actSet(int id){ if(page==2){ int k=keyOf(id); if(k==8){ if(!pass_.empty())pass_.pop_back(); } else if(k==10){ toast("Joining "+ssid_+"...",15000); snapIsle(); draw(); bool ok=wifiJoin(ssid_,pass_); toast(ok?"Connected":"Could not join. Check the password."); if(ok){ page=0;scroll=0;pass_=""; } } else if(k>0&&pass_.size()<63)pass_+=(char)k; return; }
  if(page==3){ if(id==0)padOpen(P_NEW); else { S.pin=S.salt=""; saveSettings(); page=0; scroll=0; toast("Passcode is off"); } return; }
  if(page==1){ ssid_=nets[id-100]; pass_=""; kbMode=0; page=2; return; }
#ifdef CYD
  if(id==12){ screenSetup(); return; }
#endif
  switch(id){ case 11:return; case 14:padOpen(S.pin.empty()?P_NEW:P_OLD); return; case 13:S.lock=S.lock==0?1:S.lock==1?5:S.lock==5?15:0; break; case 0:S.dark=!S.dark; theme(); break; case 1:S.bright=std::max(25,S.bright-26); break; case 2:S.bright=std::min(255,S.bright+26); break; case 3:S.sound=!S.sound; beep(); break; case 4:toast("Looking for networks...",15000); snapIsle(); draw(); nets=wifiScan(); toastEnd=0; page=1; scroll=0; return; case 5:case 6:S.tz=std::max(-720,std::min(840,S.tz+(id==5?-30:30))); applyTz(); break; case 7:case 8:case 9:case 10:{ time_t t=timeOk()?time(nullptr):1798761600; setClock(t+(id<9?3600:60)*(id&1?-1:1)); break; } } if(id>=5&&id<=10)alarmDone=time(nullptr)/60; // changing the time never sets the alarm off
  M5.Display.setBrightness(S.bright); saveSettings(); }

/* ---------- shortcuts: drag down from the top, or tap the top right corner ---------- */
static bool sliding=false; static const int ID_PSHUT=9013,QK=9020; enum{Q_WIFI,Q_ALARM,Q_DARK,Q_SOUND,Q_TORCH,Q_LOCK,Q_TIMER,Q_CALC,Q_CHESS,Q_SET};
static const int QW=TALL?224:304,QX=8,QY=TALL?36:30,QH=TALL?52:40,SY=QY+QH+(TALL?10:6),SH=TALL?46:34,QR=SY+SH+(TALL?12:6),QC=QW/4,QD=TALL?48:42,QS=TALL?74:64; // where the two wide buttons, the slider and the round buttons sit
static void panelOpen(){ if(panel||torch||app==LOCK||pad||ringing)return; panel=true; cardAt=0; ask=""; held=-1; dirty=true; }
static void slideTo(int x){ S.bright=std::max(25,std::min(255,(x-QX-20)*255/(QW-40))); }
static void drawPanel(){ hits.clear(); noclip(); cv.fillScreen((uint32_t)BG); hit(0,0,W,H,ID_PSHUT); if(TALL)drawStatus(); auto look=[](int id,bool on)->Col{ return held==QK+id?LINE:on?INK:SOFT; };
  for(int i=0;i<2;i++){ const int w=(QW-8)/2,x=QX+i*(w+8); bool on=i?S.alarmOn:wifiUp(); Col c=on&&held!=QK+i?BG:INK; box(x,QY,w,QH,QH/2,look(i,on)); shade(i?I_bell:I_wifi,x+(TALL?9:12),QY+(QH-28)/2,28,28,c); const int tx=x+(TALL?41:48),tr=w-(TALL?48:60); string b=i?hhmm(S.alarm)+(S.alarmOn?"":" off"):on?S.ssid:wOff?"Off":S.ssid.empty()?"Set up":"Joining..."; text(F_M,tx,QY+QH/2-(TALL?20:18),i?"Alarm":"Wi-Fi",c); text(F_S,tx,QY+QH/2+(TALL?2:1),fitTo(F_S,b,tr),c); hit(x,QY,w,QH,QK+i); }
  box(QX,SY,QW,SH,SH/2,SOFT); const int f=SH+(QW-SH)*(S.bright-25)/230; box(QX,SY,f,SH,SH/2,INK); shade(I_sun,QX+(SH-28)/2,SY+(SH-28)/2,28,28,BG);
  static const char*N[]={"Dark","Sound","Flashlight","Lock","Timer","Calculator","Chess","Settings"}; static const uint8_t*const P[]={I_moon,I_sound,I_torch,I_lock,I_timer,I_calc,I_chess,I_settings};
  for(int i=0;i<8;i++){ int x=QX+i%4*QC+QC/2,y=QR+i/4*QS,id=Q_DARK+i; bool on=id==Q_DARK?S.dark:id==Q_SOUND&&S.sound; box(x-QD/2,y,QD,QD,QD/2,look(id,on)); shade(P[i],x-14,y+(QD-28)/2,28,28,on&&held!=QK+id?BG:INK); text(F_S,x,y+QD+3,N[i],INK,C); hit(x-QC/2,y-2,QC,QS-2,QK+id); } }
static void actPanel(int id){ if(id==ID_PSHUT||id==ID_BACK){ panel=false; return; } id-=QK; if(id<0||id>Q_SET)return; switch(id){
  case Q_WIFI:if(S.ssid.empty()){ go(SET); return; } if(wifiUp()||!wOff)wifiOff(); else wifiStart(); break;
  case Q_ALARM:setAlarm(S.alarmOn?-1:S.alarm); break; case Q_DARK:S.dark=!S.dark; theme(); saveSettings(); break; case Q_SOUND:S.sound=!S.sound; saveSettings(); beep(); break;
  case Q_TORCH:panel=false; torch=true; break; case Q_LOCK:lock(); break; case Q_TIMER:ctab=2; go(CLOCK); break; case Q_CALC:go(CALC); break; case Q_CHESS:go(CHESS); break; case Q_SET:go(SET); break; } }

/* ---------- moving between screens ---------- */
static void leave(){ try{ if(app==EDIT)saveEdit(); if(app==PAINT)savePic(); }catch(Oops&e){ toast(e.what()); } }
static void go(int a){ panel=false; if(ui.on){ ui.quit=true; ui.next=a; return; } if(a!=app)leave(); app=a; scroll=0; dirty=true; if(a==FILES||a==NOTES){ loadList(); titles.clear(); if(a==NOTES)for(auto&e:list_)titles.push_back(noteTitle("/notes/"+e.name)); } if(a==TERM){ kb=true;kbMode=0;scroll=1<<20; } if(a==SET)page=0; if(a==HOME)loadMine(); if(a==WEB)wKb=false; if(a==CHESS)chessOpen(); if(a==STORE){ loadMine(); loadShop(); }
#ifdef LOWMEM
  if(a==PAINT&&!bits&&!picPath.empty()){ string p=picPath; try{ openPic(p); }catch(Oops&){ picPath=""; } }
#endif
}
static void act(int id){ dirty=true; if(torch&&!ringing){ torch=false; return; } if(pad&&!ringing){ actPad(id); return; } if(id==ID_YES){ auto f=askYes; ask=""; if(f)f(); return; } if(id==ID_NO){ ask=""; return; }
  if(id==ID_STOP||id==ID_MORE){ int w=ringing; ringing=QUIET; if(id==ID_MORE){ if(w==TIMER)startTimer(60); else snooze=now64()+300000; } touched=lockedAt=millis(); return; }
  if(id==ID_LOCK){ lock(); return; } if(id==ID_SHUT){ cardAt=0; return; } if(id>=ID_ISLE&&id<=ID_CLOCK){ actIsle(id); return; }
  if(id==ID_PANEL){ panelOpen(); return; } if(panel){ actPanel(id); return; }
  if(ui.on&&app!=LOCK){ actUi(id); return; } if(id==ID_PAGE){ hpage=(hpage+1)%((APPS+(int)mine.size()+PER-1)/PER); return; }
  if(id==ID_BACK){ if(app==WEB&&wKb){ wKb=false; return; } if(app==SET&&page){ page=page==3?0:page-1; scroll=0; } else if(app==EDIT)go(backTo==NOTES||backTo==FILES||backTo==TERM?backTo:HOME); else if(app==FILES&&dir!="/home"&&dir!="/"){ dir=dirOf(dir); scroll=0; loadList(); } else go(HOME); return; }
  try{ switch(app){ case HOME:if(id>=MINE)runApp(id-MINE); else go(id); break; case WEB:actWeb(id); break; case STORE:actShop(id); break; case CALC:actCalc(id); break; case CLOCK:actClock(id); break; case FILES:case NOTES:actList(id); break; case TERM:actTerm(id); break; case PAINT:actPaint(id); break; case CHESS:actChess(id); break; case SET:actSet(id); break; case EDIT:actEdit(id); break; case LOCK:wantOpen(); break; } }catch(Oops&e){ toast(e.what()); }catch(std::exception&){ toast("Not enough memory for that"); } }
static void paintAll(){ float g=ringing?(frameAt-ringFrom)/260.f:1; if(ringing&&g>=1){ drawRing(); return; } if(torch&&!ringing){ hits.clear(); noclip(); cv.fillScreen((uint32_t)0xFFFFFFu); text(F_S,W/2,H-26,"Tap to turn off",0x6A6A6A,C); hit(0,0,W,H,ID_PSHUT); return; } hits.clear(); noclip(); cv.fillScreen((uint32_t)BG); if(panel)drawPanel(); else if(pad)drawPad(); else if(app==LOCK)drawLock(); else if(ui.on){ drawUi(); bar(ui.name); } else if(app==HOME)drawHome(); else { switch(app){ case CALC:drawCalc(); break; case CLOCK:drawClock(); break; case FILES:case NOTES:drawList(); break; case TERM:drawTerm(); break; case PAINT:drawPaint(); break; case CHESS:drawChess(); break; case SET:drawSet(); break; case EDIT:drawEdit(); break; case WEB:drawWeb(); break; case STORE:drawShop(); break; } bar(title()); }
  if(ringing){ g=1-(1-g)*(1-g); int w=isW+(W-isW)*g,h=isH+(H-isH)*g; box((W-w)/2,(int)(4*(1-g)),w,h,std::min(18,h/2),0xE5341D); hits.clear(); hit(0,128+RY,W,64,ID_STOP); hit(0,194+RY,W,46,ID_MORE); return; } // the island grows until it fills the screen
  drawIsle();
  if(!ask.empty()){ hits.clear(); const int o=TALL?40:0,bw=W/2-40; box(20,70+o,W-40,100,12,INK); text(F_B,W/2,86+o,fitTo(F_B,ask,W-70),BG,C); box(34,122+o,bw,36,8,S.dark?0xD0D0D0:0x3A3A3A); text(F_M,34+bw/2,130+o,"Cancel",BG,C); hit(34,118+o,bw,44,ID_NO); box(W/2+6,122+o,bw,36,8,ACC); text(F_M,W/2+6+bw/2,130+o,"Delete",0xFFFFFF,C); hit(W/2+6,118+o,bw,44,ID_YES); }
}
static void frame(){ dirty=top=false; frameAt=millis(); aimIsle(); if(!grown)top=true; if(ringing&&frameAt-ringFrom<260)dirty=true; }
#ifdef LOWMEM
#ifdef SIM
static uint16_t whole[W*H];
#endif
static void strips(void(*f)(),int to){ for(cv.oy=0;cv.oy<to;cv.oy+=BAND){ f();
#ifdef SIM
  memcpy(whole+cv.oy*W,cv.getBuffer(),W*BAND*2);
#else
  cv.s.pushSprite(0,cv.oy);
#endif
  } cv.oy=0; }
static void draw(bool part){ int was=isH; frame(); strips(paintAll,!part?H:std::max({was,(int)isH,isle.h})>50?2*BAND:BAND); }
#else
static void draw(bool part){ frame(); paintAll();
#ifndef SIM
  int ox=(M5.Display.width()-W)/2,oy=(M5.Display.height()-H)/2; if(part)M5.Display.setClipRect(ox,oy,W,CARDH+12); cv.pushSprite(ox,oy); if(part)M5.Display.clearClipRect();
#endif
}
#endif

static void show(){ if(dirty)draw(); else if(top)draw(true); else delay(8); } // most changes to the island only need the top of the screen

/* ---------- fingers ---------- */
static int sx_,sy_,lastY,endX; static bool moved=false,repeated=false; static uint32_t downAt=0,repAt=0;
static bool isKey(int id){ return id>=KEY&&id<ID_BACK; }
static void press(int x,int y){ touched=lockedAt=millis(); fresh=false; sx_=x;sy_=lastY=y;endX=x;moved=repeated=false;downAt=repAt=millis();px_=-1;held=-1; for(auto&h:hits)if(x>=h.x&&x<h.x+h.w&&y>=h.y&&y<h.y+h.h){ held=h.id; if(h.id==ID_BACK)break; } // later ones sit on top
  if(cardAt&&held==ID_SHUT){ cardAt=0; fresh=true; } // any touch outside the open island closes it, and does nothing else
  if(app==LOCK&&!ringing&&!pad&&!cardAt&&!fresh&&held<0&&y>=LY-10&&y<LY+LH+10&&x>=LX-14&&x<LX+LH+14){ lockDrag=true; lockPos=0; lockGrab=x; dirty=true; return; }
  if(panel&&!ringing&&!cardAt&&y>=SY&&y<SY+SH){ sliding=true; held=-1; slideTo(x); dirty=true; return; }
  if(saying())toastEnd=0;
  if(app==PAINT&&!panel&&!torch&&!ui.on&&!ringing&&!pad&&ask.empty()&&y>=BAR&&y<H-FOOT&&held<0)stroke(x,y); if(isKey(held)){ beep(1500,8); act(held); } dirty=true; }
static void drag(int x,int y){ touched=millis(); if(ringing||pad)return; if(lockDrag){ lockPos=std::max(0,std::min(LMAX,x-lockGrab)); dirty=true; return; } if(sliding){ slideTo(x); dirty=true; return; } if(panel){ if(abs(y-sy_)>8||abs(x-sx_)>12){ moved=true; if(held>=0&&held!=ID_PSHUT)held=-1; dirty=true; } if(sy_-y>45){ panel=false; held=-1; } return; } if(!torch&&!cardAt&&app!=LOCK&&sy_<28&&y-sy_>30&&y-sy_>abs(x-sx_)){ panelOpen(); return; } if(app==PAINT&&px_>=0){ stroke(x,std::max(BAR,std::min(H-FOOT-1,y))); return; } if(isKey(held))return; endX=x; if(!moved&&(abs(y-sy_)>8||abs(x-sx_)>12)){ moved=true; held=-1; dirty=true; } if(moved&&!ui.on&&(app==FILES||app==NOTES||app==TERM||app==EDIT||app==SET||app==WEB||app==STORE)&&sy_>=BAR){ scroll=std::max(0,std::min(scrollMax,scroll+lastY-y)); lastY=y; dirty=true; } }
static void hold(){ if(held==K_DEL&&millis()-downAt>450&&millis()-repAt>70){ repAt=millis(); act(K_DEL); } if(stepper(held)&&millis()-downAt>450&&millis()-repAt>90){ repAt=millis(); repeated=true; act(held); } }
static void release(){ int id=held; held=-1; px_=-1; dirty=true; if(lockDrag){ lockDrag=false; if(!ringing&&!pad&&lockPos>=LMAX*85/100)wantOpen(); else lockBack=std::max<uint32_t>(1,millis()); return; } if(sliding){ sliding=false; saveSettings(); return; } if(sy_>=H)return; if(app==HOME&&!panel&&!torch&&!ui.on&&!ringing&&moved&&abs(endX-sx_)>40){ hpage=std::max(0,hpage+(endX<sx_?1:-1)); return; } if(id>=0&&!moved&&!repeated&&!isKey(id))act(id); if(app==CLOCK&&ctab==1)saveSettings(); }

static void boot(){
  M5.Speaker.setVolume(90); loadSettings(); theme(); applyTz(); clockFromChip(); mountDisk(); for(auto d:{"/home","/notes","/pictures","/apps"})if(!isDir(d))mkdir(real(d).c_str(),0755);
  try{ if(!exists("/notes/welcome.txt")&&listDir("/notes").empty()&&!exists("/home/.seen")){ writeFile("/notes/welcome.txt","Welcome to openOS\n\nTap the x to go back. Drag to scroll.\nOpen Terminal and type help.\nJoin Wi-Fi in Settings to set the clock.\n"); writeFile("/home/hello.sh","echo Hello from openOS\nfor n in 3 2 1; do\n  echo $n\n  sleep 1\ndone\nbeep\n"); writeFile("/home/.seen",""); } }catch(Oops&){ toast("Storage is not working, so nothing will save",8000); }
  if((M5.Display.width()<M5.Display.height())!=TALL)M5.Display.setRotation(TALL?0:1); M5.Display.setBrightness(S.bright);
#ifdef LOWMEM
  cv.s.setColorDepth(16); cv.s.setPsram(false); cv.s.createSprite(W,BAND);
#else
  cv.setColorDepth(16); cv.setPsram(true); if(!cv.createSprite(W,H)){ cv.setPsram(false); cv.createSprite(W,H); }
#endif
  if(!cv.getBuffer()){ M5.Display.fillScreen((uint32_t)0xFFFFFFu); M5.Display.setTextColor((uint32_t)0x111111u); M5.Display.drawString("openOS needs a Core2 or CoreS3",20,110,&fonts::Font2); while(true)delay(1000); }
#if defined(CYD)&&!defined(QEMU)
  if(!M5.Display.ready)screenSetup();
#endif
#ifdef LOWMEM
  strips([]{ noclip(); cv.fillScreen((uint32_t)BG); text(F_B,W/2,H/2-12,"openOS",INK,C); });
#else
  cv.fillScreen((uint32_t)BG); text(F_B,W/2,H/2-12,"openOS",INK,C); cv.pushSprite(0,0);
#endif
  loadMine(); termPrint("openOS 1.2. Type help."); wifiStart();
  touched=millis(); setWait(); if(!S.pin.empty()||(S.lock&&(timeOk()||!S.ssid.empty())))lock();
  sh.live=[](const string&s){ termPrint(s); draw(); };
  sh.stop=[]{ static uint32_t t=0; if(millis()-t<30)return false; t=millis(); M5.update(); delay(1); if(S.pin.empty())touched=t; ticks(); if(ui.quit)return true; if(pump&&(ringing||app==LOCK))while(ringing||app==LOCK||held>=0){ pump(); ticks(); show(); } if(dirty||top)show(); auto d=M5.Touch.getDetail(); if(!(d.isPressed()&&d.y<BAR&&d.x>W-60))return false; while(M5.Touch.getCount()){ M5.update(); delay(10); } if(ui.on)ui.quit=true; return true; };
}
static void ticks(){ static uint32_t t=0; static int sec=-1; uint32_t n=millis(); int64_t N=now64();
  if(tEnd&&ringing!=ALARM&&N>=tEnd){ tEnd=0; ring(TIMER); }
  if(snooze&&N>=snooze){ snooze=0; if(S.alarmOn)ring(ALARM); }
  if(S.alarmOn&&timeOk()){ long m=time(nullptr)/60; static long seen=0; for(long k=m>seen&&m-seen<=30?seen+1:m;k<=m;k++)if(k>alarmDone||m<alarmDone){ time_t q=(time_t)k*60; struct tm g; localtime_r(&q,&g); if(g.tm_hour*60+g.tm_min==S.alarm){ alarmDone=m; snooze=0; ring(ALARM); break; } } seen=m; } // also looks at minutes that passed while something slow was running
  if(ringing&&n-ringAt>=200){ ringAt=n; int k=rings++%8; if(k<6&&k%2==0)M5.Speaker.tone(ringing==ALARM?1047:880,150); if((int32_t)(n-ringFrom)>(ringing==ALARM?300000:60000)){ bool a=ringing==ALARM; ringing=QUIET; toast(a?"The alarm rang":"The timer rang",3600000); } } // three beeps and a rest
  if(S.lock&&app!=LOCK&&!ringing&&!torch&&n-touched>(uint32_t)S.lock*60000)lock();
  if(cardAt&&n-touched>6000&&n-cardAt>6000){ cardAt=0; top=true; } if(pad&&app==LOCK&&n-touched>20000)padOpen(0);
  setLight(); if(lockBack&&app==LOCK)dirty=true;
  if(toastEnd&&!saying()){ toastEnd=0; top=true; } int s=time(nullptr); if(s!=sec){ sec=s; if(app==HOME||app==CLOCK||app==LOCK||ringing||panel)dirty=true; else if((TALL&&s%60==0)||cardAt||tEnd||snooze||swRun||S.alarmOn)top=true; } if(app==CLOCK&&ctab==3&&swRun&&n-t>90){ t=n; dirty=true; } }
#ifndef SIM
#include <esp_sntp.h>
#ifdef CYD
#define STACK 20
#else
#define STACK 48
#endif
SET_LOOP_TASK_STACK_SIZE(STACK*1024); // scripts call themselves, and secure web pages need room
static volatile bool ntpDone=false;
#ifdef QEMU // only for test runs on an emulated chip, which has no analog hardware
extern "C" uint32_t __wrap_adc_hal_self_calibration(void*,int,int,bool){ return 0; }
extern "C" void __wrap_esp_cache_err_int_init(){} // the emulator reports false cache errors while both cores run
#define Serial Serial0
#define STEP(x) Serial0.println(x)
#else
#define STEP(x)
#endif
static void fingers();
void setup(){ char here; sh.roof=&here; sh.room=(STACK-(STACK>40?16:9))*1024;
#ifdef QEMU
  Serial0.begin(115200); STEP("setup");
#endif
#ifdef CYD
  M5.begin();
#else
  auto c=M5.config(); c.serial_baudrate=115200; M5.begin(c);
#endif
  pump=fingers; STEP("M5 ready"); Serial.begin(115200); boot(); STEP("booted"); delay(600); sntp_set_time_sync_notification_cb([](timeval*){ ntpDone=true; }); if(!S.ssid.empty())syncTime(); randomSeed(esp_random()); }
static void fingers(){
  M5.update(); auto d=M5.Touch.getDetail(); static bool down=false; int ox=(M5.Display.width()-W)/2,oy=(M5.Display.height()-H)/2;
  if(d.isPressed()){ int x=d.x-ox,y=d.y-oy; if(!down){ down=true; press(x,y); } else { drag(x,y); hold(); } } else if(down){ down=false; release(); }
  // the round buttons under a Core2 screen: left goes back, middle goes home
  if(M5.BtnA.wasClicked()){ touched=millis(); ask=""; if(ringing)act(ID_STOP); else if(pad)act(ID_SHUT); else if(app==LOCK)wantOpen(); else if(app==HOME&&!ui.on&&!panel&&!torch)lock(); else act(ID_BACK); } if(M5.BtnB.wasClicked()){ touched=millis(); ask=""; if(ringing)act(ID_STOP); else if(app==LOCK){ if(!pad)wantOpen(); } else { padOpen(0); cardAt=0; go(HOME); } }
  if(ntpDone){ ntpDone=false; setClock(time(nullptr)); dirty=true; } // keep the clock chip right too
}
void loop(){
  fingers();
  // a computer on the USB cable can type into the terminal too
  static string ser; while(Serial.available()){ char c=Serial.read(); if(c=='\r'||c=='\n'){ if(app==LOCK&&!S.pin.empty()){ ser=""; Serial.println("Locked. Open openOS on its screen first."); } else if(!ser.empty()){ touched=millis(); padOpen(0); if(app!=TERM)go(TERM); runLine(ser); for(size_t i=std::min(outAt,tl.size());i<tl.size();i++)Serial.println(tl[i].c_str()); Serial.print(ps1().c_str()); ser=""; } } else if(ser.size()<300)ser+=c; }
  ticks(); show();
}
#endif
