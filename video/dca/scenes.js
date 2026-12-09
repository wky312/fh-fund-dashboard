// 定時定額影片的場景；共用繪圖函式來自 ../composite/scene.html（make_scene.py 組成 scene.html）
const S = {};
const NOTE=(x,y,s,a=1,anchor='start')=>T(x,y,s,{size:22,fill:C.mute,anchor,op:a});

S.s1=(t,c,D)=>{
  let s='';
  const spend=[['房租','-15,000'],['餐費','-12,000'],['交通・電信','-5,000'],['購物・娛樂','-12,000']];
  const amt=[15000,12000,5000,12000];
  let bal=45000, rows='';
  spend.forEach(([l,v],i)=>{
    const at=c[0]+0.7+i*0.55, a=ap(t,at,.4);
    bal-=amt[i]*eo((t-at)/0.5);
    rows+=G(a,`${T(300,560+i*62,l,{size:28,anchor:'start'})}${T(560,560+i*62,v,{size:28,w:700,fill:C.mute,anchor:'end'})}`,10);
  });
  s+=G(ap(t,0,.7),`<rect x="250" y="200" width="360" height="660" rx="44" fill="${C.ink}"/><rect x="268" y="240" width="324" height="586" rx="26" fill="#fff"/>
    <rect x="390" y="216" width="80" height="10" rx="5" fill="#3B4757"/>
    ${T(430,310,'薪水入帳',{size:30,fill:C.mute})}${T(430,368,'+45,000',{size:50,w:700,fill:C.red})}
    ${T(430,430,'帳戶餘額',{size:24,fill:C.mute})}${T(430,482,Math.round(Math.max(1000,bal)).toLocaleString('en-US'),{size:44,w:700})}
    <line x1="300" y1="510" x2="560" y2="510" stroke="${C.line}" stroke-width="2"/>`)+rows;
  s+=G(ap(t,0.3),T(1230,330,'薪水去哪了？',{size:80,w:900,serif:true}));
  s+=card(800,450,860,230,ap(t,c[1]-0.1),`${T(1230,545,'「投資？等我存到一筆錢再說…」',{size:44,w:700})}${T(1230,620,'結果一直沒開始',{size:32,fill:C.mute})}`);
  s+=NOTE(800,740,'＊金額僅為舉例',ap(t,0.5));
  return SV(s);
};

S.s2=(t,c,D)=>{
  let s=G(ap(t,0.1,.8),`<image href="../composite/logo.png" x="${960-170}" y="150" width="340" height="125"/>`);
  s+=G(ap(t,0.6,.7),T(960,352,'REGULAR  SAVINGS  PLAN',{size:28,w:500,fill:C.gold,ls:10}));
  const ta=ap(t,c[2]-0.2,.8);
  s+=`<g opacity="${ta}" transform="translate(960 520) scale(${0.94+0.06*ta}) translate(-960 -520)">${T(960,545,'定時定額',{size:170,w:900,serif:true})}</g>`;
  const lw=600*eo((t-c[2]-0.3)/0.9);
  s+=`<rect x="${960-lw/2}" y="605" width="${lw}" height="6" fill="${C.red}"/>`;
  s+=G(ap(t,c[2]+0.6,.7),T(960,710,'每月一小筆，讓薪水慢慢變成資產',{size:54,w:500,serif:true,fill:'#3B4757'}));
  return SV(s);
};

S.s3=(t,c,D)=>{
  let s='';
  // 月曆
  let days='';
  for(let i=0;i<28;i++){
    const x=190+(i%7)*60, y=360+Math.floor(i/7)*62, on=i===5;
    const a=on?ap(t,c[0]+1.2,.5):0;
    days+=`<circle cx="${x}" cy="${y}" r="24" fill="${C.red}" opacity="${a}"/>${T(x,y+9,i+1,{size:26,w:on?700:400,fill:a>0.5?'#fff':C.ink})}`;
  }
  s+=card(140,220,460,400,ap(t,0.1),`${T(370,285,'每月固定一天',{size:36,w:900,serif:true})}${days}`);
  // 薪水 → 基金 / 生活費
  const flow=ap(t,c[1]-0.1);
  s+=card(720,330,280,170,ap(t,c[0]+0.4),`${T(860,395,'薪水帳戶',{size:30,fill:C.mute})}${T(860,460,'45,000',{size:50,w:700})}`);
  s+=G(flow,`<path d="M1010 385 C1100 360 1130 300 1210 290" stroke="${C.red}" stroke-width="8" fill="none"/><path d="M1010 445 C1100 470 1130 530 1210 540" stroke="${C.line}" stroke-width="8" fill="none"/>`);
  for(let i=0;i<4;i++){const p=((t-c[1])*0.7+i*0.25)%1; if(t>c[1]) s+=coin(lerp(1010,1210,p),lerp(385,290,ez(p)),18);}
  s+=card(1220,200,520,200,flow,`${T(1480,265,'① 先扣款，投資基金',{size:32,w:700,fill:C.red})}${T(1480,355,t<c[3]?'固定金額':'5,000',{size:t<c[3]?52:64,w:700})}`,{stroke:C.red});
  s+=card(1220,460,520,160,ap(t,c[4]+0.8),`${T(1480,520,'② 剩下的當生活費',{size:32,w:700,fill:C.mute})}${T(1480,590,'40,000',{size:48,w:700})}`);
  s+=pill(660,730,'每月最低 3,000 元',ap(t,c[2]-0.1),{fill:C.red,size:36,w:520});
  s+=pill(1260,730,'以每月 5,000 元舉例',ap(t,c[3]-0.1),{fill:C.ink,size:36,w:520});
  s+=G(ap(t,c[5]-0.1),T(960,850,'設定一次，不用天天盯盤',{size:46,w:900,serif:true}));
  return SV(s);
};

S.s3b=(t,c,D)=>{
  let s=G(ap(t,0.1),T(960,210,'扣款金額，依你的狀況決定',{size:64,w:900,serif:true}));
  const Y=720;
  s+=G(ap(t,0.2),`<line x1="260" x2="1660" y1="${Y}" y2="${Y}" stroke="${C.ink}" stroke-width="5"/>`);
  [[420,'3,000',50,C.water,c[0]+0.3],[690,'5,000',75,C.water,c[0]+0.8],[1130,'10 萬',230,C.gold,c[3]+0.1],[1460,'30 萬',360,C.red,c[3]+1.0]].forEach(([x,l,h,col,at])=>{
    const k=eo((t-at)/0.8);
    s+=`<rect x="${x-95}" y="${Y-h*k}" width="190" height="${h*k}" rx="10" fill="${col}"/>`;
    s+=G(ap(t,at,.5),T(x,Y-h*k-22,l,{size:52,w:900}));
  });
  s+=G(ap(t,c[0]+0.8),T(555,Y+58,'小額起步',{size:34,w:700,fill:C.mute}));
  s+=G(ap(t,c[3]+0.1),T(1295,Y+58,'每月大額扣款',{size:34,w:700,fill:C.red}));
  s+=card(250,300,620,210,ap(t,c[1]-0.1)*(1),`${T(560,375,'薪水較高，或已有一筆資產',{size:38,w:700})}${T(560,450,'怕一次投入買在高點',{size:34,fill:C.red,w:700,op:ap(t,c[2]-0.1)})}`);
  s+=NOTE(1660,850,'＊最低 3,000 元，以千元為單位',ap(t,0.5),'end');
  return SV(s);
};

// 微笑曲線資料
const NAV=[10,9.3,8.5,7.8,7.2,6.9,7.2,7.8,8.4,9.1,9.7,10.3];
function sim(dbl){
  let units=0,cost=0;
  return NAV.map((p,i)=>{
    const avg=units?cost/units:null;
    const m=(dbl&&avg&&NAV[i-1]<=avg*0.9)?2:1;   // 前一期淨值比平均成本低 10% 以上
    units+=5000*m/p; cost+=5000*m;
    return {m,u:5000*m/p,avg:cost/units};
  });
}
const STD=sim(false), DBL=sim(true);
const CX0=200,CX1=1280,CY0=230,CY1=560;
const cxs=i=>CX0+40+i*(CX1-CX0-80)/11, cys=v=>CY1-(v-6)/5*(CY1-CY0);
function curve(data,nM,fa,morph){
  let s=G(fa,`<rect x="${CX0}" y="${CY0-50}" width="${CX1-CX0}" height="${CY1-CY0+80}" rx="18" fill="${C.card}" stroke="${C.line}" stroke-width="2"/>
     ${T(CX0+28,CY0-8,'基金淨值',{size:26,fill:C.mute,anchor:'start'})}
     <rect x="${CX0}" y="600" width="${CX1-CX0}" height="210" rx="18" fill="${C.card}" stroke="${C.line}" stroke-width="2"/>
     ${T(CX0+28,640,'每次扣款買到的單位數',{size:26,fill:C.mute,anchor:'start'})}`);
  const fi=Math.floor(nM), fr=nM-fi, shown=fi+1;
  let pl='';
  for(let i=0;i<=fi;i++) pl+=`${cxs(i)},${cys(NAV[i])} `;
  if(fi<11) pl+=`${lerp(cxs(fi),cxs(fi+1),fr)},${lerp(cys(NAV[fi]),cys(NAV[fi+1]),fr)}`;
  s+=`<polyline points="${pl}" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" opacity="${fa}"/>`;
  if(nM>0.3){
    let a='';
    for(let i=0;i<shown;i++){const v=lerp(STD[i].avg,data[i].avg,morph); a+=`${cxs(i)-20},${cys(v)} ${cxs(i)+20},${cys(v)} `;}
    s+=`<polyline points="${a}" fill="none" stroke="${C.gold}" stroke-width="4" stroke-dasharray="10 8"/>`;
    const last=lerp(STD[shown-1].avg,data[shown-1].avg,morph);
    s+=T(Math.min(cxs(shown-1)+30,CX1-170),cys(last)+(shown>8?44:8),'平均成本',{size:24,w:700,fill:C.gold,anchor:'start'});
  }
  for(let i=0;i<shown;i++){
    const red=data[i].m===2&&morph>0.3;
    s+=`<circle cx="${cxs(i)}" cy="${cys(NAV[i])}" r="${red?14:9}" fill="${red?C.red:C.ink}"/>`;
    const bh=lerp(STD[i].u,data[i].u,morph)/1450*125;
    s+=`<rect x="${cxs(i)-22}" y="${790-bh}" width="44" height="${bh}" rx="6" fill="${red?C.red:C.water}" opacity="${cl((nM-i+1)*2)}"/>`;
    if(red) s+=T(cxs(i),782-bh,'×2',{size:24,w:700,fill:C.red,op:morph});
  }
  return s+NOTE(CX0,850,'＊示意圖，數字僅為說明，非實際績效',fa);
}

S.s4=(t,c,D)=>{
  // 下跌段配合第一句，回升段配合第二句
  const down=cl((t-0.4)/Math.max(2,c[1]-0.6)), up=cl((t-c[1])/2.8);
  const nM=down*5+up*5.999;
  let s=curve(STD,nM,ap(t,0.1),0);
  s+=card(1340,180,420,200,ap(t,c[0]+1.0),`${T(1550,255,'下跌時',{size:34,w:700,fill:C.water})}${T(1550,325,'買到更多單位',{size:40,w:700})}`);
  s+=card(1340,410,420,200,ap(t,c[1]+0.2),`${T(1550,485,'回升時',{size:34,w:700,fill:C.red})}${T(1550,555,'累積單位一起漲',{size:40,w:700})}`,{stroke:C.red});
  s+=G(ap(t,c[2]-0.1),`${T(1550,710,'微笑曲線',{size:72,w:900,serif:true,fill:C.red})}<path d="M1440 745 q110 80 220 0" stroke="${C.red}" stroke-width="8" fill="none" stroke-linecap="round"/>`);
  s+=G(ap(t,c[3]-0.1),T(1550,845,'下跌，是在累積籌碼',{size:32,w:700}));
  return SV(s);
};

S.s5=(t,c,D)=>{
  let s=G(ap(t,0.1),T(960,185,'加倍扣款：比平均成本便宜時，自動多買',{size:54,w:900,serif:true}));
  // 左：平均成本怎麼來
  s+=card(150,250,860,610,ap(t,c[0]+0.4),`${T(580,320,'① 平均成本怎麼來',{size:38,w:900,serif:true})}
     ${['扣款','投入金額','當時淨值','買到單位'].map((h,i)=>T([250,430,650,880][i],390,h,{size:26,fill:C.mute})).join('')}
     <line x1="190" x2="970" y1="415" y2="415" stroke="${C.line}" stroke-width="3"/>`);
  [['第 1 次','5,000 元','8.33 元','600'],['第 2 次','5,000 元','10 元','500'],['第 3 次','5,000 元','12.5 元','400']].forEach((r,j)=>{
    s+=G(ap(t,c[1]+j*0.6,.4),r.map((v,i)=>T([250,430,650,880][i],475+j*65,v,{size:34,w:i?700:400})).join(''),10);
  });
  s+=G(ap(t,c[1]+2.0),`<line x1="190" x2="970" y1="640" y2="640" stroke="${C.ink}" stroke-width="3"/>
     ${T(250,700,'合計',{size:34,w:700})}${T(430,700,'15,000 元',{size:36,w:900})}${T(880,700,'1,500',{size:36,w:900})}`);
  s+=G(ap(t,c[2]-0.1),`<rect x="190" y="735" width="780" height="96" rx="48" fill="${C.gold}"/>${T(580,798,'15,000 ÷ 1,500 ＝ 平均成本 10 元',{size:40,w:900,fill:'#fff'})}`);
  // 右：什麼時候加倍
  s+=card(1050,250,720,610,ap(t,c[3]-0.2),`${T(1410,320,'② 淨值便宜一成，扣款加倍',{size:38,w:900,serif:true})}
     ${T(1240,395,'平均成本',{size:28,fill:C.mute})}${T(1240,470,'10 元',{size:68,w:900,fill:C.gold})}
     ${T(1410,462,'→',{size:56,w:700,fill:C.mute})}
     ${T(1580,395,'淨值跌到',{size:28,fill:C.mute})}${T(1580,470,'9 元',{size:68,w:900,fill:C.green})}
     ${T(1410,530,'低於平均成本 10%（舉例）',{size:28,fill:C.mute})}`,{stroke:C.red});
  const k=eo((t-c[4]-0.5)/0.9);
  s+=G(ap(t,c[4]-0.1),`<rect x="1130" y="${735-70}" width="200" height="70" rx="10" fill="${C.water}"/>
     ${T(1230,645,'5,000 元',{size:36,w:700})}${T(1230,778,'平常扣款',{size:28,fill:C.mute})}
     ${T(1410,710,'→',{size:56,w:700,fill:C.red})}
     <rect x="1490" y="${735-70-70*k}" width="200" height="${70+70*k}" rx="10" fill="${C.red}"/>
     ${T(1590,715-70-70*k,'10,000 元',{size:40,w:900,fill:C.red})}${T(1590,778,'這次扣款',{size:28,fill:C.mute})}`);
  s+=pill(1410,822,'該次手續費 8 折',ap(t,c[4]+1.6),{fill:C.ink,size:28});
  s+=NOTE(960,905,'＊數字僅為舉例，未計手續費。跌幅門檻可自訂，至少 5%',ap(t,c[1]),'middle');
  return SV(s);
};

S.s5b=(t,c,D)=>{
  let s=G(ap(t,0.1),T(960,170,'同一段走勢：一般扣款 vs 加倍扣款',{size:52,w:900,serif:true}));
  const x=i=>CX0+50+i*(CX1-CX0-100)/11, y=v=>520-(v-6.5)/4*270;
  const fa=ap(t,0.2), dbl=ap(t,c[2]-0.1,.8);
  s+=G(fa,`<rect x="${CX0}" y="215" width="${CX1-CX0}" height="325" rx="18" fill="${C.card}" stroke="${C.line}" stroke-width="2"/>
     ${T(CX0+28,255,'基金淨值',{size:26,fill:C.mute,anchor:'start'})}
     <rect x="${CX0}" y="560" width="${CX1-CX0}" height="310" rx="18" fill="${C.card}" stroke="${C.line}" stroke-width="2"/>
     ${T(CX0+28,602,'每次扣款買到的單位數',{size:26,fill:C.mute,anchor:'start'})}
     <rect x="860" y="582" width="24" height="24" rx="4" fill="${C.water}"/>${T(895,603,'一般扣款',{size:24,anchor:'start'})}
     <polyline points="${NAV.map((v,i)=>x(i)+','+y(v)).join(' ')}" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round"/>`);
  s+=G(dbl,`<rect x="1040" y="582" width="24" height="24" rx="4" fill="${C.red}"/>${T(1075,603,'加倍扣款',{size:24,anchor:'start'})}`,0);
  NAV.forEach((v,i)=>{
    const two=DBL[i].m===2;
    s+=`<circle cx="${x(i)}" cy="${y(v)}" r="${two&&dbl>0.5?15:9}" fill="${two&&dbl>0.5?C.red:C.ink}" opacity="${fa}"/>`;
    const h1=STD[i].u/1450*190*eo((t-c[1]-i*0.08)/0.6), h2=DBL[i].u/1450*190*eo((t-c[2]-i*0.08)/0.6);
    s+=`<rect x="${x(i)-34}" y="${840-h1}" width="32" height="${h1}" rx="4" fill="${C.water}"/><rect x="${x(i)+2}" y="${840-h2}" width="32" height="${h2}" rx="4" fill="${C.red}" opacity="${two?1:0.35}"/>`;
    if(two) s+=T(x(i)+18,830-h2,'×2',{size:24,w:700,fill:C.red,op:dbl});
  });
  const box=(top,title,color,inv,units,avg,a)=>card(1340,top,420,305,a,`${T(1550,top+55,title,{size:36,w:900,serif:true,fill:color})}
     ${[['投入',inv],['買到單位',units],['平均成本',avg]].map(([k,v],j)=>T(1375,top+125+j*68,k,{size:28,fill:C.mute,anchor:'start'})+T(1725,top+125+j*68,v,{size:j===2?46:36,w:900,anchor:'end',fill:j===2?color:C.ink})).join('')}`,{stroke:color});
  s+=box(215,'一般扣款',C.water,'6 萬元','7,167','8.37 元',ap(t,c[1]+0.9));
  s+=box(560,'加倍扣款',C.red,'7.5 萬元','9,281','8.08 元',ap(t,c[2]+1.2));
  s+=NOTE(960,912,'＊示意圖，數字僅為說明，非實際績效，未計手續費。加倍扣款投入的金額也較多',fa,'middle');
  return SV(s);
};

S.s6=(t,c,D)=>{
  let s='';
  const X0=200,X1=1720,Y0=300,Y1=720;
  const pts=[[0,700],[.07,670],[.14,690],[.21,630],[.28,650],[.35,570],[.42,480],[.49,520],[.56,540],[.63,470],[.7,490],[.77,410],[.85,430],[.92,350],[1,320]];
  const xs=f=>X0+40+f*(X1-X0-80);
  const k=t<c[2]?0.42*eo((t-0.3)/2.4):0.42+0.58*eo((t-c[2])/2.2);
  const fade=1-ap(t,c[1],.6)*0.75;
  s+=G(ap(t,0.1),`<rect x="${X0}" y="${Y0-60}" width="${X1-X0}" height="${Y1-Y0+90}" rx="18" fill="${C.card}" stroke="${C.line}" stroke-width="2"/>`);
  s+=`<g opacity="${ap(t,0.4)*fade}"><line x1="${X0+30}" x2="${X1-30}" y1="480" y2="480" stroke="${C.red}" stroke-width="4" stroke-dasharray="14 8"/>${T(X0+40,462,'停利點',{size:30,w:700,fill:C.red,anchor:'start'})}</g>`;
  let pl='';
  for(let i=0;i<pts.length;i++){
    if(pts[i][0]<=k) pl+=`${xs(pts[i][0])},${pts[i][1]} `;
    else { const p=pts[i-1], f=(k-p[0])/(pts[i][0]-p[0]); pl+=`${xs(k)},${lerp(p[1],pts[i][1],f)}`; break; }
  }
  s+=`<polyline points="${pl}" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`;
  s+=G(ap(t,c[0]+1.6)*(1-ap(t,c[1]-0.2,.4)),pill(960,180,'停利功能：達標自動轉到你指定的基金',1,{fill:C.ink,size:36,w:760}));
  s+=G(ap(t,c[1]-0.1),T(960,190,'定時定額，建議先不停利',{size:70,w:900,serif:true,fill:C.red}));
  s+=pill(960,795,'持續扣款，讓資金累積、越滾越大',ap(t,c[2]-0.1),{fill:C.red,size:36,w:660});
  s+=NOTE(X0,865,'＊停利轉申購基金不得為股票型、可分配收益類型或外幣計價。示意圖，非實際績效',ap(t,0.4));
  return SV(s);
};

const HNAV=[["2007-10-01",31.49],["2007-10-08",30.8],["2007-10-16",30.62],["2007-10-23",30.89],["2007-10-30",30.96],["2007-11-06",29.18],["2007-11-13",27.18],["2007-11-20",27.56],["2007-11-27",26.29],["2007-12-04",27.47],["2007-12-11",26.84],["2007-12-18",24.43],["2007-12-25",25.69],["2008-01-02",26.12],["2008-01-09",25.29],["2008-01-16",25.46],["2008-01-23",23.25],["2008-01-30",23.35],["2008-02-14",23.76],["2008-02-21",24.83],["2008-02-29",25.59],["2008-03-07",25.66],["2008-03-14",24.71],["2008-03-21",25.49],["2008-03-28",25.74],["2008-04-07",26.02],["2008-04-14",26.42],["2008-04-21",26.36],["2008-04-28",26.59],["2008-05-06",26.4],["2008-05-13",26.64],["2008-05-20",26.78],["2008-05-27",25.84],["2008-06-03",25.35],["2008-06-10",24.73],["2008-06-17",24.0],["2008-06-24",23.04],["2008-07-01",21.84],["2008-07-08",21.69],["2008-07-15",21.44],["2008-07-22",22.25],["2008-07-30",22.37],["2008-08-06",21.92],["2008-08-13",22.81],["2008-08-20",22.2],["2008-08-27",22.24],["2008-09-03",21.0],["2008-09-10",20.84],["2008-09-17",18.84],["2008-09-24",19.62],["2008-10-02",18.33],["2008-10-09",17.28],["2008-10-17",16.66],["2008-10-24",16.15],["2008-10-31",16.65],["2008-11-07",16.33],["2008-11-14",15.77],["2008-11-21",15.35],["2008-11-28",15.8],["2008-12-05",15.05],["2008-12-12",15.92],["2008-12-19",16.43],["2008-12-26",15.55],["2009-01-06",16.65],["2009-01-12",15.79],["2009-01-17",15.73],["2009-02-03",15.84],["2009-02-10",16.19],["2009-02-17",16.09],["2009-02-24",15.99],["2009-03-03",16.04],["2009-03-10",16.66],["2009-03-17",17.28],["2009-03-24",17.79],["2009-03-31",17.7],["2009-04-07",18.76],["2009-04-14",19.55],["2009-04-21",19.43],["2009-04-28",18.63],["2009-05-06",21.19],["2009-05-13",21.18],["2009-05-20",21.73],["2009-05-27",22.12],["2009-06-05",21.73],["2009-06-11",21.23],["2009-06-18",20.06],["2009-06-25",21.4],["2009-07-02",22.14],["2009-07-09",22.51],["2009-07-16",22.92],["2009-07-23",23.52],["2009-07-30",23.66],["2009-08-06",23.24],["2009-08-14",23.98],["2009-08-21",22.66],["2009-08-28",23.18],["2009-09-04",24.3],["2009-09-11",24.61],["2009-09-18",25.11],["2009-09-25",24.91],["2009-10-02",25.08],["2009-10-09",25.68],["2009-10-16",25.85],["2009-10-23",26.22],["2009-10-30",24.97],["2009-11-06",25.76],["2009-11-13",26.14],["2009-11-20",26.19],["2009-11-27",25.44],["2009-12-04",26.03]];  // 復華高成長 2007/10–2009/12 實際淨值
S.h1=(t,c,D)=>{
  let s=G(ap(t,0.1),T(960,190,'隨時可以開始，不用等高低點',{size:60,w:900,serif:true}));
  s+=G(ap(t,c[1]-0.1),T(960,255,'實例：復華高成長基金｜每月 6 日扣款 5,000 元｜不停利',{size:32,w:500,fill:C.mute}));
  const X0=180,X1=1220,Y0=360,Y1=770;
  const day=x=>Date.parse(x), d0=day(HNAV[0][0]), d1=day(HNAV.at(-1)[0]);
  const vs=HNAV.map(p=>p[1]), lo=Math.min(...vs), hi=Math.max(...vs);
  const xs=x=>X0+40+(day(x)-d0)/(d1-d0)*(X1-X0-80), ys=v=>Y1-40-(v-lo)/(hi-lo)*(Y1-Y0-110);
  s+=G(ap(t,c[1]-0.1),`<rect x="${X0}" y="${Y0-60}" width="${X1-X0}" height="${Y1-Y0+100}" rx="18" fill="${C.card}" stroke="${C.line}" stroke-width="2"/>
     ${T(X0+28,Y0-18,'基金淨值（實際走勢）',{size:26,fill:C.mute,anchor:'start'})}
     ${T(X0+40,Y1+24,'2007/10',{size:22,fill:C.mute,anchor:'start'})}${T(X1-40,Y1+24,'2009/12',{size:22,fill:C.mute,anchor:'end'})}`);
  const low=HNAV.findIndex(p=>p[0]==='2008-12-05');
  const n=Math.floor(low*cl((t-c[2]-0.2)/Math.max(1.5,c[3]-c[2]))+(HNAV.length-1-low)*cl((t-c[4]-0.5)/2));
  if(t>c[2]){
    s+=`<polyline points="${HNAV.slice(0,n+1).map(p=>xs(p[0]).toFixed(1)+','+ys(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/>`;
    const p=HNAV[0];
    s+=G(ap(t,c[2]),`<circle cx="${xs(p[0])}" cy="${ys(p[1])}" r="13" fill="${C.red}"/>${T(xs(p[0])+24,ys(p[1])-14,'高點開始扣款',{size:30,w:700,fill:C.red,anchor:'start'})}`,0);
  }
  if(n>=low && t>c[3]-0.1){
    const p=HNAV[low];
    s+=G(ap(t,c[3]-0.1),`<circle cx="${xs(p[0])}" cy="${ys(p[1])}" r="13" fill="${C.green}"/>${T(xs(p[0]),ys(p[1])+46,'2008/12 低點',{size:28,w:700,fill:C.green})}`,0);
  }
  s+=card(1270,300,490,190,ap(t,c[3]-0.1),`${T(1515,365,'2008/12 帳面報酬率',{size:30,fill:C.mute})}${T(1515,455,'-36%',{size:84,w:900,fill:C.green})}`);
  s+=card(1270,520,490,290,ap(t,c[4]-0.1),`${T(1515,575,'當時累積投入 7 萬',{size:32,w:700})}${T(1515,630,'市值約 4.5 萬',{size:32,w:700})}
     ${T(1515,690,'實際虧損',{size:30,fill:C.mute})}${T(1515,775,'約 2.5 萬',{size:76,w:900,fill:C.green})}`,{stroke:C.green});
  s+=NOTE(X0,865,'＊歷史淨值回測，未計申購手續費。過去績效不代表未來績效之保證',ap(t,c[1]));
  return SV(s);
};

S.h2=(t,c,D)=>{
  let s=G(ap(t,0.1),T(960,185,'高點開始 vs 低點開始，累積賺賠金額',{size:56,w:900,serif:true}));
  s+=G(ap(t,0.3),T(960,248,'復華高成長基金｜每月 6 日扣款 5,000 元｜不停利',{size:30,fill:C.mute}));
  const cols=[640,950,1260,1590];
  s+=G(ap(t,0.4),['低點後 1 年','低點後 3 年','低點後 5 年','到 2026/12/8'].map((h,i)=>T(cols[i],345,h,{size:34,w:700})+T(cols[i],385,['2009/12','2011/12','2013/12','現在'][i],{size:22,fill:C.mute})).join(''));
  const row=(y,title,sub,color,a)=>card(150,y,1620,185,a,`<rect x="150" y="${y+28}" width="10" height="129" fill="${color}"/>
     ${T(190,y+86,title,{size:38,w:900,serif:true,anchor:'start'})}${T(190,y+134,sub,{size:26,fill:C.mute,anchor:'start'})}`);
  s+=row(415,'高點開始扣','2007/10 起',C.red,ap(t,0.5));
  s+=row(625,'低點才開始扣','2008/12 起',C.ink,ap(t,c[0]+0.8));
  // [賺賠(萬), 累積投入(萬)]
  const A=[['+2.6',13],['-2.6',25],['+14.5',37],['+677',115.5]], B=[['+1.8',6],['-1.9',18],['+11.5',30],['+594',108.5]];
  [c[1],c[2],c[3],c[4]].forEach((at,i)=>{
    [[A[i],415,at],[B[i],625,at+1.2]].forEach(([[g,inv],y,when])=>{
      const up=g[0]==='+';
      s+=G(ap(t,when,.5),`${T(cols[i],y+94,(up?'賺 ':'虧 ')+g.slice(1)+' 萬',{size:i===3?58:48,w:900,fill:up?C.red:C.green})}${T(cols[i],y+146,'投入 '+inv+' 萬',{size:24,fill:C.mute})}`,10);
    });
  });
  s+=pill(950,590,'虧損率都約 -10%',ap(t,c[2]+1.6),{fill:C.green,size:24,w:260});
  s+=G(ap(t,c[3]-0.1),`<path d="M1055 498 h70 m-18 -16 l20 16 l-20 16 M1055 708 h70 m-18 -16 l20 16 l-20 16" stroke="${C.red}" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
  s+=pill(960,852,'早開始、持續扣，累積賺到的金額較多',ap(t,c[5]-0.1),{fill:C.red,size:36,w:760});
  s+=NOTE(960,908,'＊歷史淨值回測，未計申購手續費。過去績效不代表未來績效之保證',ap(t,0.5),'middle');
  return SV(s);
};

S.s8=(t,c,D)=>{
  let s='';
  const swap=ap(t,c[3]-0.3,.6);
  if(swap<1){
    let a=G(ap(t,0.1),T(960,200,'同樣跌 10%，金額差很多',{size:60,w:900,serif:true}));
    [[390,'資產 100 萬','少 10 萬',95,0.4,c[0]+1.2],[900,'資產 500 萬','少 50 萬',170,c[1]-0.1,c[1]+0.8],[1480,'資產 1,000 萬','少 100 萬',240,c[1]+0.5,c[1]+1.6]].forEach(([x,l,v,h,at,when],i)=>{
      a+=G(ap(t,at),`${reservoir(x-h,720-h*1.5,h*2,h*1.5,0.8,t)}${T(x,785,l,{size:36,w:700})}`);
      a+=G(ap(t,when),T(x,720-h*1.5-24,v,{size:[52,64,76][i],w:900,fill:C.green}));
    });
    a+=pill(960,860,'波動大到無法承擔時，換個方式管理',ap(t,c[2]-0.1),{fill:C.ink,size:34,w:700});
    s+=`<g opacity="${1-swap}">${a}</g>`;
  }
  if(swap>0){
    let b=T(960,190,'整筆做成「複合投資法」',{size:64,w:900,serif:true});
    b+=reservoir(250,360,500,300,0.75,t)+T(500,325,'母基金（穩健）',{size:40,w:900,serif:true});
    b+=`<rect x="742" y="590" width="428" height="36" fill="#EDE6D6" stroke="${C.ink}" stroke-width="4"/>`;
    for(let i=0;i<4;i++){const p=((t-c[3])*0.6+i*0.25)%1; if(t>c[3]) b+=`<rect x="${750+p*380}" y="598" width="34" height="20" rx="10" fill="${C.water}"/>`;}
    b+=`<rect x="1170" y="560" width="500" height="100" rx="8" fill="${C.soil}"/>`;
    for(let i=0;i<5;i++) b+=plant(1225+i*98,566,eo((t-c[3]-i*0.15)/2.5));
    b+=T(1420,325,'子基金（成長）',{size:40,w:900,serif:true});
    b+=pill(960,500,'每月分批轉入',1,{fill:C.red,size:30});
    s+=`<g opacity="${swap}">${b}</g>`;
    s+=pill(600,760,'① 定時定額：累積資產',ap(t,c[4]-0.1),{fill:C.ink,size:36,w:500});
    s+=G(ap(t,c[4]+0.5),T(960,776,'→',{size:56,w:700,fill:C.red}));
    s+=pill(1320,760,'② 複合投資法：管理資產',ap(t,c[4]+0.8),{fill:C.red,size:36,w:500});
    s+=NOTE(960,850,'＊複合投資法首次申購金額不得低於 24 萬元；轉換時的贖回與申購費用依公司規定',swap,'middle');
  }
  return SV(s);
};

S.s9=(t,c,D)=>{
  const BX=170,BY=200,BW=1060,BH=620;
  let b=`<rect x="${BX}" y="${BY}" width="${BW}" height="${BH}" rx="20" fill="#fff" stroke="${C.line}" stroke-width="2"/>
   <path d="M${BX} ${BY+20} a20 20 0 0 1 20 -20 h${BW-40} a20 20 0 0 1 20 20 v40 h-${BW}z" fill="#ECE6DA"/>
   ${['#E36B5E','#E9B949','#69B36B'].map((cc,i)=>`<circle cx="${BX+32+i*28}" cy="${BY+30}" r="9" fill="${cc}"/>`).join('')}
   <rect x="${BX+140}" y="${BY+14}" width="${BW-180}" height="32" rx="16" fill="#fff"/>${T(BX+160,BY+39,'fh-invest.vercel.app/calc/dca',{size:22,fill:C.mute,anchor:'start'})}
   ${T(BX+40,BY+125,'定期定額試算',{size:38,w:900,serif:true,anchor:'start'})}
   <rect x="${BX+40}" y="${BY+142}" width="80" height="5" fill="${C.red}"/>`;
  [['每次扣款金額','NT$5,000'],['扣款日','每月 6 日'],['加倍扣款','跌 10%'],['停利','不設定']].forEach(([l,v],i)=>{
    const y=BY+200+i*92;
    b+=`${T(BX+40,y,l,{size:22,fill:C.mute,anchor:'start'})}<rect x="${BX+40}" y="${y+12}" width="330" height="48" rx="10" fill="#FAF7F0" stroke="${C.line}"/>${T(BX+58,y+45,v,{size:26,w:500,anchor:'start'})}`;
  });
  const k=eo((t-c[0]-0.2)/2.2), x0=BX+420, x1=BX+BW-40, y0=BY+190, y1=BY+BH-50;
  b+=`<rect x="${x0}" y="${y0}" width="${x1-x0}" height="${y1-y0}" rx="12" fill="#FAF7F0"/>`;
  let p1='',p2='';
  for(let i=0;i<=50;i++){const f=i/50; if(f>k) break; const x=x0+20+f*(x1-x0-40);
    p1+=`${x},${y1-30-f*220-Math.sin(f*14)*26*(0.3+f)} `; p2+=`${x},${y1-30-f*150} `;}
  b+=`<polyline points="${p2}" fill="none" stroke="${C.mute}" stroke-width="3" stroke-dasharray="8 6"/><polyline points="${p1}" fill="none" stroke="${C.red}" stroke-width="5"/>`;
  b+=T(x1-20,y0+36,'＊示意畫面',{size:20,fill:C.mute,anchor:'end'});
  let s=G(ap(t,0.1,.7),b);
  s+=G(ap(t,0.5),`${T(1500,300,'上網試算',{size:60,w:900,serif:true})}${T(1500,360,'fh-invest.vercel.app',{size:38,w:700,fill:C.red})}`);
  s+=G(ap(t,c[1]-0.1),`<rect x="1320" y="452" width="360" height="96" rx="48" fill="${C.red}"/>${T(1500,515,'立即試算 →',{size:40,w:700,fill:'#fff'})}`);
  s+=G(ap(t,c[1]+1.2),`<rect x="1320" y="590" width="360" height="96" rx="48" fill="none" stroke="${C.ink}" stroke-width="4"/>${T(1500,653,'聯絡我們',{size:40,w:700})}`);
  return SV(s);
};

S.s10=(t,c,D)=>`<div class="abs" style="inset:0;opacity:${ap(t,0.1,.7)}">
   <img src="../composite/logo.png" class="abs" style="left:${960-150}px;top:120px;width:300px">
   <div class="abs serif" style="left:0;right:0;top:300px;text-align:center;font-size:46px;font-weight:700;letter-spacing:6px">風險揭露</div>
   <div class="abs" style="left:260px;right:260px;top:390px;font-size:31px;line-height:1.75;color:#3B4757;text-align:justify">
   本影片僅為投資方法說明，不構成任何投資建議或特定基金之推介。基金投資一定有風險，基金經金管會核准或同意生效，惟不表示絕無風險。基金經理公司以往之經理績效不保證基金之最低投資收益；基金經理公司除盡善良管理人之注意義務外，不負責基金之盈虧，亦不保證最低之收益。投資人申購前應詳閱基金公開說明書。定期定額投資無法保證獲利，亦無法完全規避市場下跌之風險；停利機制係指達約定條件時自動贖回，不代表保證獲利；是否停利、是否改採複合投資法，應依個人財務狀況與風險承受度判斷。歷史實例係以復華高成長基金淨值回測（2007/10、2008/12 起至 2026/12/8，每月 6 日扣款 5,000 元，未計申購手續費、未設停利），僅為說明不同開始時點之差異。其餘圖表皆為示意，非實際績效。
   </div></div>`;
