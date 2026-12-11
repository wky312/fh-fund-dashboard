// 強勢通影片的場景；共用繪圖函式來自 ../composite/scene.html（make_scene.py 組成 scene.html）
const S = {};
const NOTE=(x,y,s,a=1,anchor='start')=>T(x,y,s,{size:22,fill:C.mute,anchor,op:a});
const TITLE=(s,a)=>G(a,T(960,200,s,{size:60,w:900,serif:true}));

S.s1=(t,c,D)=>{
  let s=TITLE('一筆錢，該買什麼？',ap(t,0.1));
  const names=['台股','全球科技','全球債券','平衡型','美國','亞太','高股息','組合型','中小型','貨幣市場','生技','原物料'];
  names.forEach((n,i)=>{
    const x=330+(i%4)*340, y=310+Math.floor(i/4)*125;
    s+=card(x,y,240,90,ap(t,0.3+i*0.12,.4),T(x+120,y+57,n,{size:32,w:700}));
  });
  s+=pill(960,760,'基金這麼多，該挑哪幾檔？',ap(t,c[0]+1.4),{fill:C.ink,size:36,w:640});
  s+=pill(960,860,'買了之後，什麼時候該換？',ap(t,c[1]-0.1),{fill:C.red,size:36,w:640});
  return SV(s);
};

S.s2=(t,c,D)=>{
  let s=G(ap(t,0.1,.8),`<image href="../composite/logo.png" x="${960-170}" y="150" width="340" height="125"/>`);
  s+=G(ap(t,0.6,.7),T(960,360,'ROBO  ADVISOR',{size:28,w:500,fill:C.gold,ls:10}));
  const ta=ap(t,c[1]-0.2,.8);
  s+=`<g opacity="${ta}" transform="translate(960 520) scale(${0.94+0.06*ta}) translate(-960 -520)">${T(960,545,'強勢通',{size:170,w:900,serif:true})}</g>`;
  s+=`<rect x="${960-300*eo((t-c[1]-0.3)/0.9)}" y="605" width="${600*eo((t-c[1]-0.3)/0.9)}" height="6" fill="${C.red}"/>`;
  s+=G(ap(t,c[1]+0.5,.7),T(960,710,'系統挑基金，你同意才調整',{size:54,w:500,serif:true,fill:'#3B4757'}));
  ['依市場調整持股比例','挑表現強勢的基金','自動汰弱留強'].forEach((l,i)=>{s+=pill(520+i*440,830,l,ap(t,[c[2],c[3],c[3]+1.2][i]-0.1),{fill:i===2?C.red:C.ink,size:32,w:400});});
  return SV(s);
};

S.s3=(t,c,D)=>{
  let s=TITLE('投入一筆錢，系統幫你配置',ap(t,0.1));
  s+=card(140,360,430,300,ap(t,c[0]+0.3),`${T(355,430,'投入一筆錢',{size:34,w:700})}${T(355,500,'最低 12 萬元',{size:36,fill:C.mute,op:ap(t,c[1]-0.1)})}<g opacity="${ap(t,c[2]-0.1)}">${T(355,590,'100 萬元',{size:76,w:900,fill:C.red})}${T(355,635,'（舉例）',{size:26,fill:C.mute})}</g>`,{stroke:C.red});
  s+=pill(355,730,'100・200・500 萬都可以',ap(t,c[1]+1.2),{fill:C.red,size:32,w:430});
  s+=card(740,380,440,260,ap(t,c[3]-0.1),`${T(960,470,'復華',{size:44,w:700})}${T(960,540,'貨幣市場基金',{size:44,w:700})}${T(960,605,'先停在這裡',{size:26,fill:C.mute})}`);
  const k=ap(t,c[4]-0.1);
  for(let i=0;i<5;i++){
    const y=300+i*115;
    s+=G(ap(t,c[4]+i*0.2,.4),`<path d="M1200 510 C1290 510 1290 ${y+45} 1370 ${y+45}" stroke="${C.line}" stroke-width="6" fill="none"/><rect x="1380" y="${y}" width="360" height="90" rx="18" fill="${C.card}" stroke="${C.red}" stroke-width="2"/>${T(1560,y+58,'標的基金 '+'ABCDE'[i],{size:32,w:700})}`,10);
  }
  s+=G(ap(t,c[3]-0.1),`<path d="M590 510 h120 m-26 -22 l28 22 l-28 22" stroke="${C.ink}" stroke-width="8" fill="none" stroke-linecap="round"/>`);
  s+=pill(960,820,'依你選的類型，配置 1 到 10 檔',k,{fill:C.ink,size:36,w:660});
  s+=NOTE(1740,900,'＊示意圖，金額僅為舉例',k,'end');
  return SV(s);
};

S.s4=(t,c,D)=>{
  let s=TITLE('三種投資類型，建議選強勢型',ap(t,0.1));
  const pick=ap(t,c[1]-0.1);
  [['強勢型','積極追求報酬','股票・平衡・組合',C.red],['均衡型','長期累積資產','股票・平衡・組合・債券',C.gold],['溫和型','風險忍受度較低','不含風險等級 RR5',C.water]].forEach(([n,w,p,col],i)=>{
    const x=170+i*540;
    s+=`<g opacity="${i?1-pick*0.55:1}">`+card(x,300,500,440,ap(t,c[0]+0.3+i*0.5),`<rect x="${x}" y="300" width="500" height="140" rx="22" fill="${col}"/>${T(x+250,395,n,{size:68,w:900,serif:true,fill:'#fff'})}
      ${T(x+250,535,w,{size:40,w:700})}${T(x+250,630,'標的',{size:26,fill:C.mute})}${T(x+250,690,p,{size:32,w:500})}`,{stroke:col})+`</g>`;
  });
  s+=G(pick,`<rect x="160" y="290" width="520" height="460" rx="28" fill="none" stroke="${C.red}" stroke-width="9"/>`,0);
  s+=pill(420,280,'建議',pick,{fill:C.ink,size:36,w:180});
  s+=pill(960,815,'多頭市場時，較能跟上漲勢',ap(t,c[2]-0.1),{fill:C.red,size:36,w:620});
  s+=NOTE(960,900,'＊溫和型標的包含股票、平衡、組合、債券型，並排除 RR5 基金',ap(t,c[2]),'middle');
  return SV(s);
};

S.s5=(t,c,D)=>{
  let s=TITLE('通知你，你授權，才調整',ap(t,0.1));
  const step=(x,n,a,l1,l2,col)=>card(x,330,380,380,a,`${T(x+190,420,n,{size:72,w:900,serif:true,fill:col})}${T(x+190,540,l1,{size:40,w:700})}${T(x+190,620,l2,{size:30,fill:C.mute})}`,{stroke:col});
  s+=step(110,'1',ap(t,c[0]),'每月檢視','看整體投資損益',C.ink);
  s+=step(550,'2',ap(t,c[1]-0.1),'發出通知','賺或賠超過 1%',C.ink);
  s+=step(990,'3',ap(t,c[4]-0.1),'你上網授權','通知日起 10 天內',C.red);
  s+=step(1430,'4',ap(t,c[4]+1.4),'執行調整','依你同意的組合',C.ink);
  [490,930,1370].forEach((x,i)=>{s+=G(ap(t,[c[1],c[4],c[4]+1.4][i]),`<path d="M${x+8} 520 h44 m-16 -16 l18 16 l-18 16" stroke="${C.red}" stroke-width="7" fill="none" stroke-linecap="round"/>`);});
  s+=pill(960,780,'正負 1% 以內，不發每月通知',ap(t,c[2]-0.1)*(1-ap(t,c[3]-0.3,.3)),{fill:C.ink,size:34,w:660});
  s+=pill(960,780,'市場重大變動時，也會不定期通知',ap(t,c[3]-0.1)*(1-ap(t,c[5]-0.3,.3)),{fill:C.ink,size:34,w:660});
  s+=pill(960,780,'沒有授權，就維持原投資組合',ap(t,c[5]-0.1),{fill:C.red,size:36,w:660});
  return SV(s);
};

S.s6=(t,c,D)=>{
  let s=TITLE('開始之前，先知道這些',ap(t,0.1));
  [['申請條件','先簽投顧委任契約，且風險屬性為「積極型」'],['費用','0.3%（可用紅利點數折抵）；之後基金轉換調整，免手續費'],['終止合約','不會自動贖回，要另外申請買回'],['自動終止','扣款失敗，或贖回任何一部分原始／標的基金']].forEach(([k,v],i)=>{
    const y=275+i*140;
    s+=card(250,y,1420,115,ap(t,c[[1,2,4,5][i]]-0.1),`<rect x="250" y="${y+22}" width="10" height="71" fill="${C.red}"/>${T(300,y+73,k,{size:38,w:900,serif:true,anchor:'start'})}${T(620,y+72,v,{size:34,anchor:'start'})}`);
  });
  s+=NOTE(960,890,'＊國中畢業以下或持有重大傷病證明者，只能選溫和型',ap(t,c[1]),'middle');
  return SV(s);
};

S.s7=(t,c,D)=>{
  const steps=[['d-robo-1.jpg',912,420,'① 選單點「新增理財機器人」'],['d-robo-2.jpg',912,270,'② 選「復華強勢通」'],['d-robo-3.jpg',775,242,'③ 看完條款，按下同意'],['d-robo-4.jpg',630,330,'④ 填金額、選強勢型、確定承作']];
  let i=0; while(i<3&&t>=c[i+2]-0.15) i++;
  let s=TITLE('到 iTrade 申請：4 個步驟',ap(t,0.1));
  const [f,w,h,l]=steps[i], k=Math.min(1300/w,540/h), W=w*k, H=h*k, a=ap(t,i?c[i+1]-0.15:c[0]+0.6,.45);
  s+=pill(960,285,l,a,{fill:C.red,size:36,w:760});
  s+=G(a,`<rect x="${960-W/2-4}" y="${350+(540-H)/2-4}" width="${W+8}" height="${H+8}" fill="#fff" stroke="${C.line}" stroke-width="3"/><image href="${f}" x="${960-W/2}" y="${350+(540-H)/2}" width="${W}" height="${H}"/>`);
  s+=NOTE(1800,915,'＊畫面僅為示範，個資已遮蔽',1,'end');
  return SV(s);
};

S.s8=(t,c,D)=>{
  let s=G(ap(t,0.1),T(960,330,'適不適合你？',{size:80,w:900,serif:true}));
  s+=G(ap(t,c[1]-0.1),`${T(960,480,'完整介紹與操作步驟',{size:36,fill:C.mute})}${T(960,560,'fh-invest.vercel.app/methods/robot',{size:54,w:700,fill:C.red})}`);
  s+=pill(960,700,'聯絡我們',ap(t,c[1]+1.2),{fill:C.ink,size:44,w:380});
  return SV(s);
};

S.s10=(t,c,D)=>`<div class="abs" style="inset:0;opacity:${ap(t,0.1,.7)}">
   <img src="../composite/logo.png" class="abs" style="left:${960-150}px;top:120px;width:300px">
   <div class="abs serif" style="left:0;right:0;top:300px;text-align:center;font-size:46px;font-weight:700;letter-spacing:6px">風險揭露</div>
   <div class="abs" style="left:260px;right:260px;top:390px;font-size:31px;line-height:1.75;color:#3B4757;text-align:justify">
   本影片僅為投資方法說明，不構成任何投資建議或特定基金之推介。基金投資一定有風險，基金經金管會核准或同意生效，惟不表示絕無風險。基金經理公司以往之經理績效不保證基金之最低投資收益；基金經理公司除盡善良管理人之注意義務外，不負責基金之盈虧，亦不保證最低之收益。投資人申購前應詳閱基金公開說明書。理財機器人之投資組合建議係依系統模型產出，不保證獲利，亦未必符合個別投資人之財務需求與投資目標。合約條件以復華投信現行合約及公告為準。圖表皆為示意。
   </div></div>`;
