// Stratégie optimale solo (maximise l'espérance du total) pour les règles du Yam's Club.
// V[mask][up] : espérance des points futurs (prime comprise) quand les cases de mask sont remplies et que le haut vaut up (plafonné à 63).
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#define NC 13
static int ms[462][6], mlen[462], nms=0; // multiset: counts per face 1..6 in ms[i][0..5]
static int idx5[252], n5=0; // indices of full rolls
static int pos5[462]; // index in 0..251 for full rolls
static int pts[252][NC];
static double pr[462]; // prob of multiset when rolling len dice
// transitions: keep j -> list of (full roll pos, prob)
static int *tOut[462]; static double *tP[462]; static int tN[462];
static int sub[252][32], nsub[252];
static float *V;
static int find(int c[6]){for(int i=0;i<nms;i++){int ok=1;for(int f=0;f<6;f++)if(ms[i][f]!=c[f]){ok=0;break;}if(ok)return i;}return -1;}
static double fact(int n){return n<2?1:n*fact(n-1);}
static void gen(int c[6],int len,int m){memcpy(ms[nms],c,24);mlen[nms]=len;nms++;if(len<5)for(int v=m;v<6;v++){c[v]++;gen(c,len+1,v);c[v]--;}}
static int score(int k,int c[6]){int s=0,mx=0;for(int f=0;f<6;f++){s+=c[f]*(f+1);if(c[f]>mx)mx=c[f];}
  if(k<6)return c[k]*(k+1);
  int run=0,best=0;for(int f=0;f<6;f++){run=c[f]?run+1:0;if(run>best)best=run;}
  int n2=0,n3=0;for(int f=0;f<6;f++){if(c[f]==2)n2++;if(c[f]==3)n3++;}
  switch(k){case 6:return mx>=3?s:0;case 7:return mx>=4?s:0;case 8:return (n2==1&&n3==1)||mx==5?25:0;
    case 9:return best>=4?30:0;case 10:return best>=5?40:0;case 11:return mx==5?50:0;default:return s;}}
int main(){int c[6]={0};gen(c,0,0);
  for(int i=0;i<nms;i++){double p=fact(mlen[i]);for(int f=0;f<6;f++)p/=fact(ms[i][f]);pr[i]=p/pow(6,mlen[i]);
    if(mlen[i]==5){pos5[i]=n5;idx5[n5++]=i;}else pos5[i]=-1;}
  for(int r=0;r<252;r++)for(int k=0;k<NC;k++)pts[r][k]=score(k,ms[idx5[r]]);
  for(int j=0;j<nms;j++){int need=5-mlen[j];int cnt=0;for(int o=0;o<nms;o++)if(mlen[o]==need)cnt++;
    tOut[j]=malloc(cnt*sizeof(int));tP[j]=malloc(cnt*sizeof(double));tN[j]=0;
    for(int o=0;o<nms;o++)if(mlen[o]==need){int cc[6];for(int f=0;f<6;f++)cc[f]=ms[j][f]+ms[o][f];tOut[j][tN[j]]=pos5[find(cc)];tP[j][tN[j]]=pr[o];tN[j]++;}}
  for(int r=0;r<252;r++){int *cr=ms[idx5[r]];int d[5],n=0;for(int f=0;f<6;f++)for(int q=0;q<cr[f];q++)d[n++]=f;nsub[r]=0;
    for(int m=0;m<32;m++){int cc[6]={0};for(int q=0;q<5;q++)if(m>>q&1)cc[d[q]]++;int j=find(cc);int dup=0;for(int s=0;s<nsub[r];s++)if(sub[r][s]==j)dup=1;if(!dup)sub[r][nsub[r]++]=j;}}
  V=calloc((1<<NC)*64,sizeof(float));
  double fin[252],e2[252],e1[252],kv[462];
  for(int pc=NC-1;pc>=0;pc--)for(int mask=0;mask<(1<<NC);mask++){if(__builtin_popcount(mask)!=pc)continue;
    for(int up=0;up<64;up++){
      for(int r=0;r<252;r++){double b=-1e9;for(int k=0;k<NC;k++){if(mask>>k&1)continue;int p=pts[r][k];int nu=up;double bonus=0;
          if(k<6){nu=up+p;if(nu>=63){if(up<63)bonus=37;nu=63;}}double v=p+bonus+V[(mask|1<<k)*64+nu];if(v>b)b=v;}fin[r]=b;}
      for(int j=0;j<nms;j++){double s=0;for(int t=0;t<tN[j];t++)s+=tP[j][t]*fin[tOut[j][t]];kv[j]=s;}
      for(int r=0;r<252;r++){double b=-1e9;for(int s=0;s<nsub[r];s++){double v=kv[sub[r][s]];if(v>b)b=v;}e2[r]=b;}
      for(int j=0;j<nms;j++){double s=0;for(int t=0;t<tN[j];t++)s+=tP[j][t]*e2[tOut[j][t]];kv[j]=s;}
      for(int r=0;r<252;r++){double b=-1e9;for(int s=0;s<nsub[r];s++){double v=kv[sub[r][s]];if(v>b)b=v;}e1[r]=b;}
      double s=0;for(int r=0;r<252;r++)s+=pr[idx5[r]]*e1[r];V[mask*64+up]=s;}
    if(mask==0||pc<2)fprintf(stderr,"pc %d mask %d V0=%f\n",pc,mask,V[mask*64]);}
  fprintf(stderr,"V(start)=%f\n",V[0]);
  FILE *f=fopen("V.bin","wb");fwrite(V,sizeof(float),(1<<NC)*64,f);fclose(f);return 0;}
