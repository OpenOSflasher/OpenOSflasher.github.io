// Chess: the rules and a computer opponent. Squares are rank*16+file, so a1 is 0 and h8 is 119.
#pragma once
#include <stdint.h>
#include <string>
#include <vector>
#include <algorithm>
struct Chess{
  struct Mv{ uint8_t a,b; int8_t pro; int16_t s; }; struct Undo{ int8_t took,ep; uint8_t cas,half; };
  int8_t q[128]; int side,cas,ep,half,king[2]; std::string log; std::vector<uint32_t> seen; // log is every move as e2e4
  Chess(){ reset(); }
  void reset(){ static const int8_t B[]={4,2,3,5,6,3,2,4}; for(int i=0;i<128;i++)q[i]=0; for(int f=0;f<8;f++){ q[f]=B[f]; q[16+f]=1; q[96+f]=-1; q[112+f]=-B[f]; } side=1; cas=15; ep=-1; half=0; king[0]=4; king[1]=116; log.clear(); seen.assign(1,key()); }
  uint32_t key()const{ uint32_t h=2166136261u; for(int i=0;i<128;i++)if(!(i&0x88))h=(h^(uint8_t)(q[i]+7))*16777619u; h=(h^(side+2))*16777619u; h=(h^cas)*16777619u; return (h^(uint8_t)ep)*16777619u; }
  static const int8_t*dirs(){ static const int8_t D[]={1,-1,16,-16,15,17,-15,-17,14,18,-14,-18,31,33,-31,-33}; return D; } // straight, slanted, knight
  bool hit(int s,int by)const{ const int8_t*D=dirs(); for(int d:{15,17}){ int t=s-by*d; if(!(t&0x88)&&q[t]==by)return true; } for(int i=8;i<16;i++){ int t=s+D[i]; if(!(t&0x88)&&q[t]==2*by)return true; }
    for(int i=0;i<8;i++){ int t=s+D[i]; if(t&0x88)continue; if(q[t]==6*by)return true; while(!(t&0x88)&&!q[t])t+=D[i]; if(!(t&0x88)&&(q[t]==5*by||q[t]==(i<4?4:3)*by))return true; } return false; }
  bool check()const{ return hit(king[side<0],-side); }
  // every move that follows how the pieces walk. play() then refuses the ones that leave the king in danger
  int gen(Mv*o,bool caps=false,bool all=false)const{ static const int V[]={0,1,3,3,5,9,20}; const int8_t*D=dirs(); int n=0; auto add=[&](int a,int b,int pro){ o[n++]={(uint8_t)a,(uint8_t)b,(int8_t)pro,(int16_t)((q[b]?V[abs(q[b])]*16-V[abs(q[a])]+100:0)+(pro==5?150:0))}; };
    auto pawn=[&](int a,int b){ int r=b>>4; if(r==0||r==7){ add(a,b,5); if(all)for(int p=2;p<5;p++)add(a,b,p); } else add(a,b,0); };
    for(int a=0;a<120;a++){ if(a&0x88){ a+=7; continue; } int p=q[a]*side; if(p<=0)continue;
      if(p==1){ int b=a+16*side; if(!(b&0x88)&&!q[b]){ if(!caps||(b>>4)%7==0)pawn(a,b); if(!caps&&(a>>4)==(side>0?1:6)&&!q[b+16*side])add(a,b+16*side,0); } for(int d:{15,17}){ b=a+d*side; if(!(b&0x88)&&(q[b]*side<0||b==ep))pawn(a,b); } continue; }
      int i0=p==2?8:p==3?4:0,i1=p==2?16:p==4?4:8; for(int i=i0;i<i1;i++)for(int b=a+D[i];!(b&0x88);b+=D[i]){ int t=q[b]*side; if(t>0)break; if(t<0||!caps)add(a,b,0); if(t||p==2||p==6)break; }
      if(p==6&&!caps&&(cas>>(side>0?0:2)&3)&&!hit(a,-side)){ int c=cas>>(side>0?0:2); if((c&1)&&!q[a+1]&&!q[a+2]&&!hit(a+1,-side))add(a,a+2,0); if((c&2)&&!q[a-1]&&!q[a-2]&&!q[a-3]&&!hit(a-1,-side))add(a,a-2,0); } }
    return n; }
  static int keepCas(int s){ return s==4?~3:s==0?~2:s==7?~1:s==116?~12:s==112?~8:s==119?~4:~0; }
  bool play(const Mv&m,Undo&u){ int p=q[m.a]; u={q[m.b],(int8_t)ep,(uint8_t)cas,(uint8_t)half}; half=q[m.b]||abs(p)==1?0:std::min(250,half+1); q[m.b]=m.pro?m.pro*side:p; q[m.a]=0; if(abs(p)==1&&m.b==ep)q[m.b-16*side]=0; if(abs(p)==6){ king[side<0]=m.b; if(m.b==m.a+2){ q[m.a+1]=q[m.a+3]; q[m.a+3]=0; } else if(m.b+2==m.a){ q[m.a-1]=q[m.a-4]; q[m.a-4]=0; } }
    cas&=keepCas(m.a)&keepCas(m.b); ep=-1; if(abs(p)==1&&abs(m.b-m.a)==32)for(int d:{-1,1}){ int t=m.b+d; if(!(t&0x88)&&q[t]==-side)ep=(m.a+m.b)/2; } side=-side; if(hit(king[side>0],side)){ back(m,u); return false; } return true; }
  void back(const Mv&m,const Undo&u){ side=-side; int p=m.pro?side:q[m.b]; q[m.a]=p; q[m.b]=u.took; if(abs(p)==1&&m.b==u.ep)q[m.b-16*side]=-side; if(abs(p)==6){ king[side<0]=m.a; if(m.b==m.a+2){ q[m.a+3]=q[m.a+1]; q[m.a+1]=0; } else if(m.b+2==m.a){ q[m.a-4]=q[m.a-1]; q[m.a-1]=0; } } ep=u.ep; cas=u.cas; half=u.half; }
  std::vector<Mv> moves(){ std::vector<Mv> v(256); int n=gen(v.data()),k=0; Undo u; for(int i=0;i<n;i++)if(play(v[i],u)){ back(v[i],u); v[k++]=v[i]; } v.resize(k); return v; }
  bool move(int a,int b){ for(auto&m:moves())if(m.a==a&&m.b==b){ Undo u; play(m,u); if(!half)seen.clear(); seen.push_back(key()); for(int s:{a,b}){ log+=(char)('a'+(s&7)); log+=(char)('1'+(s>>4)); } return true; } return false; }
  bool load(const std::string&s){ reset(); std::string t=s; for(size_t i=0;i+3<t.size();i+=4){ int a=(t[i+1]-'1')*16+t[i]-'a',b=(t[i+3]-'1')*16+t[i+2]-'a'; if((a|b)&~119||!move(a,b))return false; } return true; }
  void undo(int n){ load(log.substr(0,log.size()-std::min(log.size(),(size_t)n*4))); }
  int count(uint32_t k)const{ return std::count(seen.begin(),seen.end(),k); }
  enum{ON,MATE,STUCK,SAME,FIFTY,FEW}; // how the game stands
  int state(){ if(moves().empty())return check()?MATE:STUCK; if(count(key())>=3)return SAME; if(half>=100)return FIFTY; int n=0; for(int i=0;i<128;i++)if(!(i&0x88)&&q[i]){ int p=abs(q[i]); if(p==1||p>=4&&p<6)return ON; if(p<4)n++; } return n<2?FEW:ON; }

  /* the opponent looks ahead, counts pieces, and likes useful squares */
  std::vector<Mv> pool; uint32_t nodes,most; bool out; uint32_t(*clock)()=nullptr; uint32_t until;
  int eval()const{ static const int V[]={0,100,320,330,500,900,0};
    static const int8_t T[7][32]={{},{0,0,0,0,50,50,50,50,10,10,20,30,5,5,10,25,0,0,0,20,5,-5,-10,0,5,10,10,-20,0,0,0,0},{-50,-40,-30,-30,-40,-20,0,0,-30,0,10,15,-30,5,15,20,-30,0,15,20,-30,5,10,15,-40,-20,0,5,-50,-40,-30,-30},{-20,-10,-10,-10,-10,0,0,0,-10,0,5,10,-10,5,5,10,-10,0,10,10,-10,10,10,10,-10,5,0,0,-20,-10,-10,-10},{0,0,0,0,5,10,10,10,-5,0,0,0,-5,0,0,0,-5,0,0,0,-5,0,0,0,-5,0,0,0,0,0,0,5},{-20,-10,-10,-5,-10,0,0,0,-10,0,5,5,-5,0,5,5,-5,0,5,5,-10,5,5,5,-10,0,0,0,-20,-10,-10,-5},{-30,-40,-40,-50,-30,-40,-40,-50,-30,-40,-40,-50,-30,-40,-40,-50,-20,-30,-30,-40,-10,-20,-20,-20,20,20,0,0,20,30,10,0}}; // half a board each, far rank first. The other half mirrors it
    int s=0,big=0; for(int i=0;i<120;i++){ if(i&0x88){ i+=7; continue; } int p=q[i]; if(!p||abs(p)==6)continue; int f=i&7,r=i>>4,k=abs(p); if(k>1)big+=V[k]; int v=V[k]+T[k][(p>0?7-r:r)*4+(f<4?f:7-f)]; s+=p>0?v:-v; }
    for(int c=0;c<2;c++){ int i=king[c],f=i&7,r=i>>4,v=big>2600?T[6][(c?r:7-r)*4+(f<4?f:7-f)]:-6*(abs(2*f-7)+abs(2*r-7)); s+=c?-v:v; } return s*side; }
  bool stop(){ if(++nodes>=most)out=true; else if(clock&&nodes%256==0&&(int32_t)(clock()-until)>=0)out=true; return out; }
  static void best(Mv*v,int i,int n){ int k=i; for(int j=i+1;j<n;j++)if(v[j].s>v[k].s)k=j; std::swap(v[i],v[k]); }
  int calm(int al,int be,size_t at,int left){ int s=eval(); if(s>=be||!left||at+256>pool.size()||stop())return s; al=std::max(al,s); Mv*v=&pool[at]; int n=gen(v,true); Undo u; for(int i=0;i<n;i++){ best(v,i,n); if(!play(v[i],u))continue; int t=-calm(-be,-al,at+n,left-1); back(v[i],u); if(out)return s; if(t>s){ s=t; if(t>=be)break; al=std::max(al,t); } } return s; }
  int look(int d,int al,int be,size_t at,int ply){ if(ply&&half>=100)return 0; if(d<=0)return calm(al,be,at,6); if(at+256>pool.size()||stop())return eval(); Mv*v=&pool[at]; int n=gen(v),top=-32000; Undo u; bool ch=check(); if(ch&&ply<8)d++; for(int i=0;i<n;i++){ best(v,i,n); if(!play(v[i],u))continue; int t=-look(d-1,-be,-al,at+n,ply+1); back(v[i],u); if(out)return 0; if(t>top){ top=t; if(t>=be)break; al=std::max(al,t); } } return top==-32000?ch?ply-30000:0:top; }
  // level 0 easy, 1 normal, 2 hard. rnd gives any number, ms is how long hard may think
  Mv think(int level,uint32_t(*rnd)(),uint32_t ms,uint32_t limit=200000){ auto v=moves(); if(v.empty())return {0,0,0,0}; pool.assign(1100,Mv()); nodes=0; most=limit; out=false; if(clock)until=clock()+ms; for(size_t i=v.size();i>1;i--)std::swap(v[i-1],v[rnd()%i]); std::stable_sort(v.begin(),v.end(),[](const Mv&a,const Mv&b){ return a.s>b.s; });
    Mv pick=v[0]; const int fuzz=level==0?140:level==1?24:log.size()<24?12:0,deep=level==0?1:level==1?2:12; Undo u;
    for(int d=1;d<=deep;d++){ int top=-32000; size_t w=0; for(size_t i=0;i<v.size();i++){ play(v[i],u); int f=fuzz?rnd()%fuzz:0,t=count(key())>1||half>=100?0:-look(d-1,-32000,top==-32000?32000:-(top-f),0,1); back(v[i],u); if(out)break; if(t+f>top){ top=t+f; w=i; } } if(top>-32000&&(!out||w||d==1)){ pick=v[w]; std::rotate(v.begin(),v.begin()+w,v.begin()+w+1); } if(out||top>29000||top<-29000||v.size()==1)break; }
    pool.clear(); pool.shrink_to_fit(); return pick; }
};
