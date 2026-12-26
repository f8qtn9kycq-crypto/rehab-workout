const VIDEO='t-5uhHRFao0';
const KEY='cyfit-daily:v1:logs', DRAFT='cyfit-daily:v1:draft', MAX_BREATHING_LOGS=2000;
const moves=[
 {id:'side-roll',name:'側躺前後滾動',category:'姿勢整合',tag:'身體覺察',time:89,end:164,dose:'每側 15 次',doseLabel:'影片示範量',unit:'次',equipment:'瑜珈墊、滾筒',referenceVideo:{id:'RHef-p_XNQ8',duration:'1:16',title:'右側躺呼吸與內收肌拉回',source:'Keep It Moving Physical Therapy & Wellness'},steps:['側躺於地面，滾筒放在兩側大腿靠近膝部的位置。','下側腿貼近墊面並微彎；上側腿跨過滾筒、膝微彎，腳略微抬起。角度只供辨識姿勢，不必勉強追求一致。','胸廓與骨盆一起輕微向前、向後滾動，配合自然呼吸。','前後往返算 1 次。完成這一側後，再換另一側。'],cue:'胸廓與骨盆一起移動，不要把滾筒壓在腰下。',note:'影片允許向前時吸氣或吐氣，沒有固定呼吸拍數。'},
 {id:'diagonal-slide',name:'四足跪對側滑動',category:'姿勢整合',tag:'身體控制',time:164,end:237,dose:'每側 10 次',doseLabel:'影片示範量',unit:'次',equipment:'瑜珈墊、可平順滑動的地面',steps:['採四足跪姿，手臂與大腿大致垂直地面。','左手沿地面向前滑，右腳同時向後滑，再回到起始位置。','換右手與左腳，做相同的滑動與返回。','腰部不要下塌，避免身體明顯扭轉或側移；配合呼吸，不需刻意過度繃緊。'],cue:'手腳貼地滑動；不是把手腳抬高的鳥狗式。',note:'影片左右交替，各側累計 10 次。計數器會提示目前要做的對側組合。'},
 {id:'wall-breath',name:'跪姿推牆呼吸',category:'姿勢整合',tag:'呼吸覺察',time:237,end:315,dose:'15 次呼吸',doseLabel:'影片示範量',unit:'次呼吸',equipment:'瑜珈墊、牆面、滾筒（或瑜珈磚／墊子）',steps:['跪在地上，與牆約保持一臂距離，雙手貼牆。','大腿間夾住滾筒；影片也示範可用瑜珈磚或墊子替代。','手推牆，臀部向後移，保持這個姿勢。','依自己的節奏呼吸，一次吸氣加吐氣記為 1 次。'],cue:'保持姿勢呼吸；不必每次呼吸都前後移動。',note:'本整理版未納入影片的骨盆底收縮提示，不提供憋尿或凱格爾訓練。'},
 {id:'supine-breath',name:'一般仰躺呼吸',category:'基礎呼吸',tag:'放鬆',dose:'自己配速',doseLabel:'不設定次數',unit:'次呼吸',equipment:'瑜珈墊或床面',sourceVideo:{id:'6YB0pv3iv0g',start:0,end:34,title:'Rehab My Patient｜How to do Diaphragmatic breathing lying down'},supplementalVideos:[{kind:'中文補充',id:'PWWC9PyvoF4',start:60,end:278,title:'龍禹物理治療師｜下背痛與肩頸痛的好幫手，腹式呼吸原來這麼重要'}],officialSources:[{label:'CUH 呼吸練習',url:'https://www.cuh.nhs.uk/patient-information/breathing-exercises/'},{label:'NHS 舒緩呼吸',url:'https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/'}],steps:['仰躺，雙膝彎曲、雙腳平放，讓頭、頸與肩膀放鬆。','一手放上胸，一手放在下肋骨／上腹部，先觀察自然呼吸。','吸氣時，下胸與腹部溫和向外擴張；不要聳肩或刻意吸到很滿。','自然吐氣，感覺下胸與腹部回到起始位置；若頭暈或不適，先停止並休息。'],cue:'呼吸保持柔和；上胸與肩膀盡量少動，不追求大幅度。',note:'主要參考影片全片示範仰躺屈膝、一手胸口、一手腹部；龍禹物理治療師影片作中文原理補充。圖解與文字不設定秒數、組數或個人處方。'},
 {id:'seated-breath',name:'坐姿橫膈膜呼吸',category:'基礎呼吸',tag:'日常',dose:'自己配速',doseLabel:'不設定次數',unit:'次呼吸',equipment:'穩固、有靠背的椅子',sourceVideo:{id:'f4ehQ7dtsIs',start:42,end:81,title:'康揚物理治療師｜銀髮族坐姿心肺訓練運動'},supplementalVideos:[{kind:'醫院版本',id:'iWMGG6e6n64',start:16,end:36,title:'臺大醫院｜新冠肺炎病患出院前後的呼吸運動'},{kind:'原理解說',id:'JYgQ5-sNSUc',start:360,end:null,title:'安健維康物理治療所｜正確呼吸'},{kind:'常見錯誤',id:'Hg6uHfTgfM4',start:926,end:1049,title:'啾c物理治療師｜你可能做錯的腹式呼吸'},{kind:'胸腔復健',id:'ouEcidf6LkA',start:39,end:64,title:'童綜合醫院｜呼吸不「肺」力 教您正確做復健'},{kind:'一分鐘跟練',id:'5OUMtx7jevA',start:158,end:246,title:'World Gym Taiwan｜一分鐘呼吸練習'}],officialSources:[{label:'王文妤物理治療師文章',url:'https://blog.worldgymtaiwan.com/breathing-exercises-to-relieve-anxiety'},{label:'CUH 呼吸練習',url:'https://www.cuh.nhs.uk/patient-information/breathing-exercises/'}],steps:['坐在穩固椅子上，背部有支撐，雙腳平放地面，頭、頸與肩膀放鬆。','一手放上胸，一手放在下肋骨／上腹部。','吸氣時，感覺下胸與腹部溫和擴張；維持軀幹穩定，不要聳肩。','自然吐氣，讓下胸與腹部回到起始位置；依自己的節奏呼吸。'],cue:'雙腳踩穩、肩頸放鬆；不要為了吸得更深而抬肩或拱腰。',note:'康揚影片 0:42 起示範坐姿腹式呼吸。其他專業影片分別補充醫院版本、呼吸原理、常見錯誤與胸腔復健；不代表每支影片的姿勢都與圖解完全相同。'},
 {id:'supine-9090-supported',name:'90/90 支撐式呼吸',category:'基礎呼吸',tag:'感知',dose:'自己配速',doseLabel:'不設定次數',unit:'次呼吸',equipment:'穩固椅子、頭部薄墊',sourceVideo:{id:'-QU_7brsLcA',start:0,end:222,title:'Peterson Physical Therapy｜Supine 90-90 Diaphragmatic Breathing'},steps:['仰躺，頭部舒適放在薄墊上，把雙側小腿完整放在穩固椅面。','調整身體與椅子的距離，讓小腿有支撐；不必勉強追求固定角度。','一手放上胸，一手放在下肋骨／上腹部，柔和吸氣，觀察下胸與腹部擴張。','自然吐氣並維持支撐；若頭暈、疼痛或不適，立即停止。'],cue:'讓椅面承托小腿；肩頸放鬆，不用腳壓椅或刻意吸到很滿。',note:'來源影片顯示頭部薄墊與雙側小腿置於椅面。本站不新增秒數、組數或個人處方。'},
 {id:'supine-9090-hip-lift',name:'90/90 骨盆抬升式呼吸',category:'基礎呼吸',tag:'核心',dose:'自己配速',doseLabel:'不設定次數',unit:'次呼吸',equipment:'牆面、小球',sourceVideo:{id:'rFKqazQIxuw',start:0,end:56,title:'Keep It Moving Physical Therapy & Wellness｜90/90 Hip Lift Against Wall'},steps:['仰躺，雙腳踩牆，雙膝間輕放小球。','維持鞋底完整接觸牆面，依來源示範讓尾骨輕微離地；不是抬高橋式。','保持上背、肩頸與頭部有支撐，雙手輕放下肋骨／上腹部，依自己的節奏呼吸。','如果大腿、腰背、膝部或呼吸感到不適，放下骨盆並停止。'],cue:'只做來源示範的小幅尾骨抬離；不要追求高度或憋氣。',note:'圖解只辨識腳牆接觸、膝間小球與小幅骨盆位置；不提供保持秒數、組數或適用判定。'}
];
// 圖解是來源動作的靜態改寫；切換圖片不計次，也不改變訓練狀態。
const illustrations = [
 {summary:'先讓下側腿貼墊、上側腿跨過滾筒，再讓胸廓與骨盆一起小幅前後移動。圖中僅示範一側。',frames:[
  {file:'side-roll-pose.png',webp:'side-roll-pose.webp',width:1585,height:992,motion:'setup',title:'側躺，放好滾筒',text:'頭靠下方手臂。下側腿貼墊並微彎；上側腿跨過滾筒，膝微彎、腳略抬。',alt:'側躺人物以下方手臂承托頭部；下側腿接近伸直並貼墊，上側髖與膝屈曲，滾筒位於雙腿之間，上側小腿向右上伸出。'},
  {file:'side-roll-pose.png',webp:'side-roll-pose.webp',width:1585,height:992,motion:'forward',title:'胸廓與骨盆一起向前',text:'維持下側腿貼墊、上側腿跨滾筒的姿勢。胸廓與骨盆一起輕微向前滾，配合自然呼吸。',alt:'保持相同側躺人物、腿位、鞋子與大腿間滾筒；兩個短弧表示胸廓和骨盆一起小幅向前轉動。'},
  {file:'side-roll-pose.png',webp:'side-roll-pose.webp',width:1585,height:992,motion:'back',title:'一起向後，再換側',text:'維持腿部位置，胸廓與骨盆一起輕微向後滾。前後往返算 1 次；完成後換側。',alt:'保持相同側躺人物、腿位、鞋子與大腿間滾筒；兩個短弧表示胸廓和骨盆一起小幅向後轉動。'}]},
 {summary:'手掌與腳趾沿地面滑動，左右交替。每滑出再回到起點，才記 1 次。',frames:[
  {file:'diagonal-slide-setup.png',webp:'diagonal-slide-setup.webp',width:1584,height:993,motion:'setup',title:'四足跪，找到起點',text:'手臂與大腿大致垂直地面，雙手與雙膝支撐。背部大致平穩，不讓腰部下塌。',alt:'四足跪人物，雙手位於肩膀下方、雙膝位於髖下方，手掌與膝部接觸地面。'},
  {file:'diagonal-slide-left.png',webp:'diagonal-slide-left.webp',width:1584,height:993,motion:'slide-left',title:'左手向前，右腳向後',text:'左手與右腳沿地面滑出，右手與左膝繼續支撐。不要把手腳抬到空中。',alt:'左手向前貼地滑、右腳向後貼地滑；右手和左膝留在原處支撐，手與鞋都沒有抬離地面。'},
  {file:'diagonal-slide-setup.png',webp:'diagonal-slide-setup.webp',width:1584,height:993,motion:'slide-return',title:'滑回起點，記 1 次',text:'把滑出的手腳沿地面收回四足跪起點。這一次滑出加返回完成後，才按計數。',alt:'共用相同四足跪起點人物；向內箭頭表示手與腳沿地面收回，恢復雙手雙膝支撐。'},
  {file:'diagonal-slide-right.png',webp:'diagonal-slide-right.webp',width:1584,height:993,motion:'slide-right',title:'換右手與左腳',text:'換右手向前、左腳向後滑，再回到起點。左右交替，影片示範每側 10 次，共 20 次。',alt:'右手向前貼地滑、左腳向後貼地滑；左手和右膝留在原處支撐，手與鞋都沒有抬離地面。'}]},
 {summary:'先把臀部往後移，再維持同一姿勢呼吸。吸吐時不需要反覆前後搖動。',frames:[
  {file:'wall-kneel-setup.png',webp:'wall-kneel-setup.webp',width:1584,height:993,motion:'setup',equipment:'wall-roller',title:'跪姿，雙手貼牆',text:'與牆約一臂距離，雙膝跪地，雙手貼牆。大腿間夾滾筒；來源也提供瑜珈磚或墊子作替代。',alt:'側面人物雙膝跪地、軀幹直立、雙手貼牆；右上局部圖顯示滾筒位於大腿之間。'},
  {file:'wall-kneel-hinge.png',webp:'wall-kneel-hinge.webp',width:1584,height:993,motion:'wall-hinge',equipment:'wall-roller',title:'推牆，臀部向後移',text:'手保持推牆，臀部向後移，找到能舒適維持的位置。膝部仍在地面。',alt:'雙手仍接觸牆面、雙膝跪地，臀部向後移並在髖部折疊；右向箭頭只表示進入姿勢的方向。'},
  {file:'wall-kneel-hinge.png',webp:'wall-kneel-hinge.webp',width:1584,height:993,motion:'wall-breathe',equipment:'wall-roller',title:'保持姿勢，自然呼吸',text:'停留在這個姿勢，依自己的節奏吸氣、吐氣。一次吸氣加吐氣算 1 次，不設定秒數。',alt:'共用相同臀部後移、雙手推牆姿勢；吸氣與吐氣文字只表示保持姿勢自然呼吸，沒有身體前後搖動箭頭。'}]},
 {summary:'仰躺、屈膝、雙腳平放。一手放上胸，一手放下肋骨／上腹部，觀察溫和擴張與回復。',frames:[
  {file:'supine-breath-pose.png',webp:'supine-breath-pose.webp',width:1584,height:993,motion:'setup',title:'仰躺屈膝，放好雙手',text:'雙腳平放，頭、頸與肩膀放鬆。一手放上胸，一手放在下肋骨／上腹部。',alt:'側面仰躺人物雙膝彎曲、雙腳平放，一手放上胸，另一手放在下肋骨與上腹部。'},
  {file:'supine-breath-pose.png',webp:'supine-breath-pose.webp',width:1584,height:993,motion:'supine-inhale',title:'吸氣，感受下胸與腹部擴張',text:'柔和吸氣，感覺下胸與腹部向外擴張；肩膀維持放鬆。',alt:'仰躺人物維持相同屈膝與雙手位置，綠色弧線表示下胸與腹部在吸氣時溫和向外擴張。'},
  {file:'supine-breath-pose.png',webp:'supine-breath-pose.webp',width:1584,height:993,motion:'supine-exhale',title:'自然吐氣，回到起始位置',text:'自然吐氣，感覺下胸與腹部回復；不要用力把腹部壓扁。',alt:'仰躺人物維持相同屈膝與雙手位置，綠色弧線表示吐氣時下胸與腹部自然回到起始位置。'}]},
 {summary:'坐在有靠背的穩固椅子上，雙腳踩穩。一手上胸、一手下肋骨，肩頸保持放鬆。',frames:[
  {file:'seated-breath-pose.png',webp:'seated-breath-pose.webp',width:1584,height:993,motion:'setup',title:'坐穩，放鬆肩頸',text:'背部有支撐，雙腳平放地面。一手放上胸，一手放在下肋骨／上腹部。',alt:'側面坐姿人物背靠椅背、雙腳平放，一手放上胸，另一手放在下肋骨與上腹部。'},
  {file:'seated-breath-pose.png',webp:'seated-breath-pose.webp',width:1584,height:993,motion:'seated-inhale',title:'吸氣，感受下胸與腹部擴張',text:'柔和吸氣，感覺下胸與腹部向外擴張；不要聳肩或拱腰。',alt:'坐姿人物維持相同背部支撐與雙腳平放，綠色弧線表示吸氣時下胸與腹部溫和向外擴張。'},
  {file:'seated-breath-pose.png',webp:'seated-breath-pose.webp',width:1584,height:993,motion:'seated-exhale',title:'自然吐氣，維持坐姿',text:'自然吐氣，讓下胸與腹部回復，軀幹保持穩定。',alt:'坐姿人物維持相同背部支撐與雙腳平放，綠色弧線表示吐氣時下胸與腹部自然回復。'}]},
 {summary:'頭部用薄墊支撐，雙側小腿完整放在穩固椅面，再觀察下胸與腹部的溫和起伏。',frames:[
  {file:'supine-9090-supported-pose.png',webp:'supine-9090-supported-pose.webp',width:1584,height:993,motion:'supported-setup',title:'頭與小腿放好支撐',text:'頭部舒適放在薄墊上，雙側小腿完整放在穩固椅面；肩頸保持放鬆。',alt:'側面仰躺人物頭部枕薄墊，雙側小腿完整置於穩固椅面，髖膝彎曲，一手上胸、一手下肋骨。'},
  {file:'supine-9090-supported-pose.png',webp:'supine-9090-supported-pose.webp',width:1584,height:993,motion:'supported-inhale',title:'吸氣，觀察下胸與腹部擴張',text:'柔和吸氣，感覺下胸與腹部向外擴張；椅面繼續承托小腿。',alt:'相同 90/90 椅面支撐仰躺姿勢；綠色弧線表示吸氣時下胸與腹部溫和擴張。'},
  {file:'supine-9090-supported-pose.png',webp:'supine-9090-supported-pose.webp',width:1584,height:993,motion:'supported-exhale',title:'自然吐氣，維持支撐',text:'自然吐氣，讓下胸與腹部回復；不要用腳壓椅或刻意把腹部壓扁。',alt:'相同 90/90 椅面支撐仰躺姿勢；綠色弧線表示吐氣時下胸與腹部自然回復。'}]},
 {summary:'雙腳完整踩牆、膝間輕夾小球，只讓尾骨小幅離地；這不是抬高橋式。',frames:[
  {file:'supine-9090-hip-lift-pose.png',webp:'supine-9090-hip-lift-pose.webp',width:1584,height:993,motion:'hip-lift-setup',title:'腳踩牆，建立小幅抬升',text:'雙腳完整接觸牆面，膝間輕放小球。尾骨只小幅離地，上背、肩頸與頭部保持支撐。',alt:'側面仰躺人物雙腳平貼牆面，髖膝彎曲，膝間有小球，尾骨只小幅離地，上背與頭部仍有支撐。'},
  {file:'supine-9090-hip-lift-pose.png',webp:'supine-9090-hip-lift-pose.webp',width:1584,height:993,motion:'hip-lift-inhale',title:'維持小幅位置，柔和吸氣',text:'維持腳牆接觸與膝間小球，柔和吸氣；不要抬成高橋或憋氣。',alt:'相同 90/90 腳踩牆與膝間小球姿勢；綠色弧線表示維持小幅骨盆位置時柔和吸氣。'},
  {file:'supine-9090-hip-lift-pose.png',webp:'supine-9090-hip-lift-pose.webp',width:1584,height:993,motion:'hip-lift-exhale',title:'自然吐氣，不追求高度',text:'自然吐氣並維持小幅位置；如腰背、大腿或膝部不適，放下骨盆並停止。',alt:'相同 90/90 腳踩牆與膝間小球姿勢；綠色弧線表示自然吐氣，骨盆沒有繼續抬高。'}]}
];
const figureSteps = {};
function motionOverlay(direction) {
 if(['forward','back'].includes(direction)){
  const forward=direction==='forward',marker=`motion-arrow-${direction}`,first=forward?'M202 174 Q231 150 257 176':'M257 176 Q230 150 202 174',second=forward?'M300 190 Q330 167 357 195':'M357 195 Q329 167 300 190';
  return `<svg class="motion-overlay" viewBox="0 0 640 420" aria-hidden="true" focusable="false"><defs><marker id="${marker}" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="3.5" markerHeight="3.5" orient="auto"><path d="M1 1 10 6 1 11" fill="none" stroke="#214d45" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></marker></defs><path d="${first}" marker-end="url(#${marker})"/><path d="${second}" marker-end="url(#${marker})"/></svg>`;
 }
 if(['slide-left','slide-right','slide-return'].includes(direction)){
  const returning=direction==='slide-return',marker=`motion-arrow-${direction}`,hand=returning?'M85 344 H190':'M190 344 H85',foot=returning?'M565 336 H470':'M470 336 H565';
  return `<svg class="motion-overlay" viewBox="0 0 640 420" aria-hidden="true" focusable="false"><defs><marker id="${marker}" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="3.5" markerHeight="3.5" orient="auto"><path d="M1 1 10 6 1 11" fill="none" stroke="#214d45" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></marker></defs><path d="${hand}" marker-end="url(#${marker})"/><path d="${foot}" marker-end="url(#${marker})"/></svg>`;
 }
 if(direction==='wall-hinge')return '<svg class="motion-overlay" viewBox="0 0 640 420" aria-hidden="true" focusable="false"><defs><marker id="motion-arrow-wall-hinge" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="3.5" markerHeight="3.5" orient="auto"><path d="M1 1 10 6 1 11" fill="none" stroke="#214d45" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></marker></defs><path d="M400 254 H520" marker-end="url(#motion-arrow-wall-hinge)"/></svg>';
 if(direction==='wall-breathe')return '';
 if(direction==='hip-lift-setup')return '<svg class="motion-overlay" viewBox="0 0 640 420" aria-hidden="true" focusable="false"><defs><marker id="motion-arrow-hip-lift-setup" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="3.5" markerHeight="3.5" orient="auto"><path d="M1 1 10 6 1 11" fill="none" stroke="#214d45" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></marker></defs><path d="M376 360 V326" marker-end="url(#motion-arrow-hip-lift-setup)"/></svg>';
 if(['supine-inhale','supine-exhale','seated-inhale','seated-exhale','supported-inhale','supported-exhale','hip-lift-inhale','hip-lift-exhale'].includes(direction)){
  const inhale=direction.endsWith('inhale'),seated=direction.startsWith('seated'),marker=`motion-arrow-${direction}`;
  const left=seated?(inhale?'M287 162 Q267 193 288 226':'M276 226 Q256 193 277 162'):(inhale?'M286 216 Q265 244 287 272':'M274 272 Q253 244 275 216');
  const right=seated?(inhale?'M354 162 Q374 193 353 226':'M365 226 Q385 193 364 162'):(inhale?'M360 216 Q381 244 359 272':'M372 272 Q393 244 371 216');
  return `<svg class="motion-overlay" viewBox="0 0 640 420" aria-hidden="true" focusable="false"><defs><marker id="${marker}" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="3.5" markerHeight="3.5" orient="auto"><path d="M1 1 10 6 1 11" fill="none" stroke="#214d45" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></marker></defs><path d="${left}" marker-end="url(#${marker})"/><path d="${right}" marker-end="url(#${marker})"/></svg>`;
 }
 return '';
}
function equipmentOverlay(kind) {
 if(kind!=='wall-roller')return '';
 return '<svg class="motion-overlay equipment-overlay" viewBox="0 0 640 420" aria-hidden="true" focusable="false"><rect x="480" y="32" width="136" height="128" rx="16"/><path class="thigh" d="M512 78 503 138 M578 78 587 138"/><g class="roller"><rect x="526" y="93" width="48" height="27" rx="9"/><ellipse cx="526" cy="106.5" rx="8" ry="13.5"/></g></svg>';
}
function frameOverlay(frame) {return equipmentOverlay(frame.equipment)+motionOverlay(frame.motion);}
const assetRevisions={'side-roll-pose.png':'20261129','side-roll-pose.webp':'20261129'};
function assetUrl(file){const revision=assetRevisions[file];return `assets/exercises/${file}${revision?`?v=${revision}`:''}`;}
function frameMedia(frame) {
 const source=frame.webp?`<source type="image/webp" srcset="${assetUrl(frame.webp)}">`:'';
 const width=frame.width||640,height=frame.height||420;
 return `<div class="figure-visual" data-motion="${frame.motion||'none'}"><picture>${source}<img src="${assetUrl(frame.file)}" alt="${esc(frame.alt)}" width="${width}" height="${height}" loading="lazy" decoding="async"></picture>${frameOverlay(frame)}</div>`;
}
// The preview is guide-only. A lazy module failure never interrupts the breathing app.
let guideMotionPreview=null,guideMotionRequest=0,guideMotionLoadingButton=null,guideMotionLoadingCleanup=null;
function clearGuideMotionLoadingListeners(){guideMotionLoadingCleanup?.();guideMotionLoadingCleanup=null;}
function stopGuideMotionPreview(){
 guideMotionRequest++;clearGuideMotionLoadingListeners();guideMotionPreview?.dispose();guideMotionPreview=null;
 if(guideMotionLoadingButton){guideMotionLoadingButton.textContent='播放姿勢示意';guideMotionLoadingButton=null;}
}
async function toggleGuideMotionPreview(button){
 if(guideMotionPreview){guideMotionPreview.toggle();return;}
 if(guideMotionLoadingButton){stopGuideMotionPreview();return;}
 const request=++guideMotionRequest;guideMotionLoadingButton=button;button.textContent='取消載入';
 button.closest('figure').querySelector('[data-wall-breath-status]').textContent='';
 const preference=window.matchMedia('(prefers-reduced-motion: reduce)'),initialReduced=preference.matches;
 const cancelPending=(message='')=>{
  if(request!==guideMotionRequest)return;
  stopGuideMotionPreview();
  if(message&&button.isConnected)button.closest('figure').querySelector('[data-wall-breath-status]').textContent=message;
 };
 const onPreference=event=>{if(event.matches)cancelPending('已依減少動態效果設定暫停。可查看原圖。');};
 const onPageHide=()=>cancelPending();
 const onVisibility=()=>{if(document.hidden)cancelPending();};
 if(preference.addEventListener)preference.addEventListener('change',onPreference);
 else preference.addListener?.(onPreference);
 window.addEventListener('pagehide',onPageHide);document.addEventListener('visibilitychange',onVisibility);
 guideMotionLoadingCleanup=()=>{
  if(preference.removeEventListener)preference.removeEventListener('change',onPreference);
  else preference.removeListener?.(onPreference);
  window.removeEventListener('pagehide',onPageHide);document.removeEventListener('visibilitychange',onVisibility);
 };
 try{
  const module=await import('./wall-breath-preview.js');
  if(request!==guideMotionRequest||!button.isConnected)return;
  if(!initialReduced&&preference.matches){cancelPending('已依減少動態效果設定暫停。可查看原圖。');return;}
  if(document.hidden){cancelPending();return;}
  clearGuideMotionLoadingListeners();guideMotionLoadingButton=null;
  guideMotionPreview=module.createWallBreathPreview(button,{initialReduced});guideMotionPreview.toggle();
 }catch{
  if(request!==guideMotionRequest||!button.isConnected)return;
  clearGuideMotionLoadingListeners();guideMotionLoadingButton=null;button.textContent='播放姿勢示意';
  button.closest('figure').querySelector('[data-wall-breath-status]').textContent='動畫無法載入，請參考原圖或文字步驟。';
 }
}
function wallBreathPreviewControls(index,context,frame){
 if(context!=='guide'||moves[index].id!=='wall-breath'||frame!==1)return '';
 return '<div class="guide-motion-preview-controls"><button type="button" data-wall-breath-toggle aria-describedby="wall-breath-preview-note">播放姿勢示意</button><button type="button" data-wall-breath-restore hidden>查看原圖</button></div><p id="wall-breath-preview-note" class="small muted">只示意髖部小幅後移並停留，非完整起始姿勢、推牆或滾筒壓力、呼吸節奏或計次；滾筒配置請參考原圖。</p><p data-wall-breath-status role="status" class="small muted"></p>';
}
function diagram(index, context='guide') {
 const item=illustrations[index],key=`${context}-${index}`,step=figureSteps[key]||0;
 return `<section class="diagram" data-diagram="${key}" data-move="${index}" aria-label="${moves[index].name}分步圖解"><div class="diagram-heading"><h3>分步圖解</h3></div><p class="diagram-summary">${item.summary}</p><div class="diagram-frames">${item.frames.map((f,i)=>`<figure class="diagram-frame ${step===i?'is-selected':''}" data-frame="${i}">${frameMedia(f)}<figcaption><span class="figure-step">步驟 ${i+1}</span><h4>${f.title}</h4><p>${f.text}</p><button class="figure-enlarge" data-enlarge="${index}" data-frame-index="${i}">放大圖解<span class="sr-only">：${f.title}</span></button>${wallBreathPreviewControls(index,context,i)}</figcaption></figure>`).join('')}</div><div class="diagram-controls"><button data-figure-key="${key}" data-figure-delta="-1" aria-label="${moves[index].name}圖解上一步" ${step===0?'disabled':''}>‹ 上一步</button><span class="diagram-position" role="status" aria-live="polite">${step+1} / ${item.frames.length}</span><button data-figure-key="${key}" data-figure-delta="1" aria-label="${moves[index].name}圖解下一步" ${step===item.frames.length-1?'disabled':''}>下一步 ›</button></div><p class="diagram-caption">姿勢示意，角度與幅度不是達標要求。看圖切換不會增加練習次數。</p></section>`;
}
function changeFigure(button) {
 stopGuideMotionPreview();
 const root=button.closest('[data-diagram]'),index=Number(root.dataset.move),key=root.dataset.diagram;
 const currentStep=figureSteps[key]||0;
 const next=Math.max(0,Math.min(illustrations[index].frames.length-1,currentStep+Number(button.dataset.figureDelta)));
 figureSteps[key]=next;
 root.querySelectorAll('[data-frame]').forEach((frame,i)=>frame.classList.toggle('is-selected',i===next));
 root.querySelector('.diagram-position').textContent=`${next+1} / ${illustrations[index].frames.length}`;
 root.querySelector('[data-figure-delta="-1"]').disabled=next===0;
 root.querySelector('[data-figure-delta="1"]').disabled=next===illustrations[index].frames.length-1;
 // 到達邊界時，把焦點留在可用的另一個步驟按鈕，不落回頁面頂端。
 if(button.disabled)root.querySelector(`[data-figure-delta="${next===0?1:-1}"]`).focus();
}
let figureTrigger=null;
function openFigure(index,frameIndex,trigger) {
 stopGuideMotionPreview();
 const frame=illustrations[index].frames[frameIndex];figureTrigger=trigger;
 if(session&&view==='session'){session.paused=true;persistDraft();updateCounter();}
 $('#figure-title').textContent=`${moves[index].name} · ${frame.title}`;
 if(frame.webp)$('#figure-source').srcset=assetUrl(frame.webp);else $('#figure-source').removeAttribute('srcset');
 $('#figure-image').src=assetUrl(frame.file);
 $('#figure-image').alt=frame.alt;
 $('#figure-motion').innerHTML=frameOverlay(frame);
 $('#figure-description').textContent=frame.text;
 $('#figure-stage').classList.remove('is-zoomed');
 $('#zoom-figure').textContent='放大至 2 倍';$('#zoom-figure').setAttribute('aria-pressed','false');
 $('#figure-dialog').showModal();$('#close-figure').focus();
}
function closeFigure(){ $('#figure-dialog').close();if(figureTrigger?.isConnected)figureTrigger.focus(); }

// 第二動作保留影片的左右交替順序，20 次滑動等於各側 10 次。
const queue=[{move:0,side:'左側躺',target:15},{move:0,side:'右側躺',target:15},{move:1,side:'左右交替',target:20},{move:2,side:'維持姿勢呼吸',target:15}];
function queueForMove(move){
 if(move===0)return queue.slice(0,2).map(item=>({...item}));
 if(move===1)return [{move:1,side:'左右交替',target:20}];
 if(move===2)return [{move:2,side:'維持姿勢呼吸',target:15}];
 return [{move,side:'自己配速',target:null}];
}
function validQueue(items){return Array.isArray(items)&&items.length>=1&&items.length<=4&&items.every(item=>item&&Number.isInteger(item.move)&&item.move>=0&&item.move<moves.length&&typeof item.side==='string'&&item.side.length>0&&item.side.length<=20&&(item.target===null||(Number.isInteger(item.target)&&item.target>=1&&item.target<=100)));}
function queueForRecord(record){return record?.version===2&&validQueue(record.queue)?record.queue:queue;}
const redFlagText='劇烈急性疼痛、麻木／刺痛／無力／電流感、頭暈／噁心／發燒、近期跌倒／碰撞／外傷、無法承重、關節變形、腫脹／發熱／發紅，或新出現／惡化的神經症狀';
const safetyText='如果疼痛增加、出現麻木無力，或感覺不穩，請停止本次訓練，並建議諮詢醫師或物理治療師。';
const $=s=>document.querySelector(s), main=$('#main');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function read(key,fallback){try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):fallback;}catch{return fallback;}}
let logs=read(KEY,[]);if(!Array.isArray(logs))logs=[];
function validDraft(d){const items=d?.version===1?queue:d?.version===2&&validQueue(d.queue)?d.queue:null;return !!(items&&Number.isInteger(d.index)&&d.index>=0&&d.index<=items.length&&Array.isArray(d.counts)&&d.counts.length===items.length&&d.counts.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=(items[i].target??999))&&Array.isArray(d.skipped)&&d.skipped.length===items.length&&d.skipped.every(flag=>typeof flag==='boolean')&&typeof d.id==='string'&&typeof d.startedAt==='string'&&(['practice','rest'].includes(d.kind))&&(d.kind==='rest'?(d.painBefore===null||(Number.isInteger(d.painBefore)&&d.painBefore>=0&&d.painBefore<=10)):(Number.isInteger(d.painBefore)&&d.painBefore>=0&&d.painBefore<=3)));}
let releaseSessionLock=null;
function withSessionLock(action){if(releaseSessionLock){action();return;}if(!navigator.locks){notify('此瀏覽器不支援練習資料保護，請更新瀏覽器。動作指南仍可閱讀。');return;}navigator.locks.request('cyfit-daily-active-session',{ifAvailable:true},async lock=>{if(!lock){notify('另一個分頁正在編輯練習。請回到該分頁，或關閉它後再試；進度不會被覆蓋。');return;}let unlock;const held=new Promise(resolve=>unlock=resolve);releaseSessionLock=unlock;const latest=read(DRAFT,null);if(validDraft(latest))draft=latest;else draft=null;action();if(!session){releaseSessionLock();releaseSessionLock=null;}else await held;}).catch(()=>notify('無法取得練習資料保護，請重新整理後再試。'));}
// Safety answers belong to the movement/draft shown before we take the cross-tab lock.
function draftIntent(value){
 if(!value)return null;
 const item=queueForRecord(value)[value.index];
 return JSON.stringify([value.id,value.startedAt,value.kind,value.version,value.index,item?.move??null,item?.side??null,value.painBefore]);
}
function withUnchangedDraft(expected,action){
 withSessionLock(()=>{
  if(draftIntent(draft)!==expected){
   plannedMove=null;preflightDraftIntent=null;before=null;flags=null;fit=false;
   nav('today');notify('另一個分頁的練習狀態已更新。請重新選擇並確認身體狀況。');
   return;
  }
  action();
 });
}
const supineVariants=[3,5,6];
let cached=read(DRAFT,null),draft=validDraft(cached)?cached:null,session=null,plannedMove=null,preflightDraftIntent=null,view='today',before=null,flags=null,fit=false,after=null,symptomPain=null,symptomFlag=null,videoTrigger=null,toastTimer,selectedSupineMove=3;
function notify(text){$('#notice').textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#notice').textContent='',5500);}
function persistDraft(){draft=session;try{localStorage.setItem(DRAFT,JSON.stringify(session));}catch{notify('此瀏覽器無法保存暫存，請保持頁面開啟並匯出紀錄。');}}
const rehabHome=$('a.rehab-home'), navNotice=$('#blocked-nav-notice'), navMessage=$('#blocked-nav-message');
const rehabExit=$('#rehab-exit-dialog'), rehabExitStay=$('#rehab-exit-stay');
const relatedGuideAvailable=rehabHome.getAttribute?.('href')==='/';
let relatedGuideRequest;
function mountRelatedGuideLink(){
 const heading=main.querySelector('.guide-page-heading');
 if(!heading||!relatedGuideAvailable)return;
 relatedGuideRequest??=fetch('/breathing-related',{cache:'no-store'})
  .then(async response=>{
   if(!response.ok||response.redirected)return false;
   const target=new DOMParser().parseFromString(await response.text(),'text/html');
   return target.querySelector('meta[name="rehab-breathing-related"]')?.getAttribute('content')==='available';
  })
  .catch(()=>false)
  .finally(()=>{relatedGuideRequest=undefined;});
 return relatedGuideRequest.then(hasRelated=>{
  if(!hasRelated||!heading.isConnected)return;
  const link=document.createElement('a');
  link.href='/breathing-related';
  link.textContent='查看相關動作';
  link.className='text-btn';
  heading.append(link);
 });
}

let navTrigger=null;
function hasActivePractice(){return Boolean(session&&['session','finish'].includes(view));}
function alignNavNotice(){
 rehabHome.classList.remove('is-notice-pinned');
 const link=rehabHome.getBoundingClientRect();
 if(link.top<0||link.bottom>window.innerHeight)rehabHome.classList.add('is-notice-pinned');
}
function closeNavNotice(restore=false){
 if(navNotice.hidden)return;
 navNotice.hidden=true;
 navMessage.textContent='';
 rehabHome.classList.remove('is-notice-pinned');
 const trigger=navTrigger;
 navTrigger=null;
 if(restore&&trigger?.isConnected)trigger.focus({preventScroll:true});
}
function nav(tab,trigger=null,fromKeyboard=false){
 if(hasActivePractice()){
  navTrigger=trigger;
  navNotice.hidden=false;
  navMessage.textContent=view==='session'?'先結束這次練習，再切頁。':'先儲存這次紀錄，再切頁。';
  alignNavNotice();
  if(fromKeyboard)navMessage.focus({preventScroll:true});
  return;
 }
 closeNavNotice();
 view=tab;render();window.scrollTo(0,0);main.focus({preventScroll:true});
}
rehabHome.addEventListener('click',event=>{
 if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||!hasActivePractice())return;
 event.preventDefault();
 $('#rehab-exit-message').textContent=view==='session'
  ?'練習尚未結束。返回主站不會把這次練習存進紀錄。'
  :'分數和備註尚未儲存。返回主站不會把它們加進紀錄。';
 if(!rehabExit.open)rehabExit.showModal();
 rehabExitStay.focus();
});
rehabExitStay.addEventListener('click',()=>rehabExit.close());
$('#rehab-exit-confirm').addEventListener('click',()=>window.location.assign(rehabHome.href));
rehabExit.addEventListener('close',()=>rehabHome.focus({preventScroll:true}));
$('#blocked-nav-close').addEventListener('click',()=>closeNavNotice(true));
document.addEventListener('click',event=>{
 if(!rehabExit.open&&!navNotice.contains(event.target)&&!rehabHome.contains(event.target))closeNavNotice();
},true);
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!event.defaultPrevented&&!navNotice.hidden&&!document.querySelector('dialog[open]')){
  event.preventDefault();closeNavNotice(true);
 }
});
window.addEventListener('resize',()=>{if(!navNotice.hidden)alignNavNotice();});
window.addEventListener('scroll',()=>{if(!navNotice.hidden)alignNavNotice();},{passive:true});
function updateNav(){document.querySelectorAll('[data-tab]').forEach(b=>{if(b.dataset.tab===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});}
function practiceFooter(){return `<footer class="footer-note">練習筆記，不是復健處方。</footer>`;}
function guideSources(){return `<footer class="footer-note">影片整理與練習紀錄，不是復健處方或診斷。<br>來源：<a href="https://www.youtube.com/watch?v=${VIDEO}" target="_blank" rel="noopener noreferrer">側躺前後滾動／四足跪對側滑動／跪姿推牆呼吸</a> · <a href="https://www.youtube.com/watch?v=6YB0pv3iv0g" target="_blank" rel="noopener noreferrer">一般仰躺呼吸</a> · <a href="https://www.youtube.com/watch?v=PWWC9PyvoF4&t=60s" target="_blank" rel="noopener noreferrer">腹式呼吸（補充）</a> · <a href="https://www.youtube.com/watch?v=-QU_7brsLcA" target="_blank" rel="noopener noreferrer">90/90 支撐式呼吸</a> · <a href="https://www.youtube.com/watch?v=rFKqazQIxuw" target="_blank" rel="noopener noreferrer">90/90 骨盆抬升式呼吸</a> · <a href="https://www.youtube.com/watch?v=f4ehQ7dtsIs&t=42s" target="_blank" rel="noopener noreferrer">坐姿橫膈膜呼吸</a> · 本站非來源作者官方網站。</footer>`;}
function week(){let today=new Date(),start=new Date(today);start.setDate(today.getDate()-6);return `<div class="week">${Array.from({length:7},(_,i)=>{let d=new Date(start);d.setDate(start.getDate()+i);let key=dateKey(d),done=logs.some(l=>l.date===key&&l.kind==='practice');return `<div class="day ${done?'done':''} ${i===6?'current':''}"><div>${['日','一','二','三','四','五','六'][d.getDay()]}</div><span aria-label="${key}${done?' 有練習紀錄':''}">${done?'✓':d.getDate()}</span></div>`;}).join('')}</div>`;}
const postureGroups=[
  {id:'seated',label:'坐',indices:[4]},
  {id:'lying',label:'躺',indices:[...supineVariants,0]},
  {id:'kneeling',label:'跪',indices:[1,2]},
];
// Decorative category silhouettes; the individual exercises retain their own diagrams.
const postureGlyphs={
  seated:'<circle cx="13.5" cy="5.3" r="2.9"/><path d="M12.6 9.4c1.8-.5 3.1.5 3.4 2.2l.4 2.5h3.8a2.2 2.2 0 0 1 2.1 1.7l1.4 5.2h2a1.6 1.6 0 0 1 0 3.2h-3.4a1.6 1.6 0 0 1-1.6-1.2l-1.5-5.4h-5.5a2.8 2.8 0 0 1-2.8-2.7V12c0-1.2.6-2.2 1.7-2.6Z"/><path d="M6.5 10a1.35 1.35 0 0 1 2.7 0v8.9h9.1l.8 2.4H10l-.6 2.9H6.5l1-4a2.4 2.4 0 0 1-1-1.8Z"/>',
  lying:'<circle cx="6.4" cy="14.6" r="3"/><path d="M10.5 17.5c.2-2.1 2.3-3.4 4.7-3.4h3.3a6 6 0 0 1 2.7.6l4 2.2h3.7a1.8 1.8 0 0 1 0 3.6H13.4c-1.7 0-3-1.2-2.9-3Z"/><rect x="2.4" y="21.9" width="28.7" height="2" rx="1"/>',
  kneeling:'<circle cx="14.5" cy="5.4" r="2.9"/><path d="M14 9.4c1.8-.1 2.8.8 3.2 2.3l1.4 3.6 4.7 3.5a2.8 2.8 0 0 1-1.7 5H10a1.7 1.7 0 0 1 0-3.4h7.3l-2.6-2.1a4.5 4.5 0 0 1-1.5-2.2l-1.2-3.6a2.4 2.4 0 0 1 2-3.1Z"/><path d="m16 11.5 4.5 2.6 3.5-1a1.3 1.3 0 0 1 .8 2.5l-4.1 1.3c-.4.1-.8 0-1.2-.2L15 14.3Z"/>',
};
function postureGlyph(id){
 return `<svg class="posture-glyph" width="36" height="30" viewBox="-3 -2 38 32" fill="currentColor" aria-hidden="true" focusable="false">${postureGlyphs[id]}</svg>`;
}
const pickerShortNames=['側躺滾動','四足跪滑動','跪姿推牆','仰躺呼吸','坐姿呼吸','90/90 小腿放椅上','90/90 腳踩牆'];
const pickerMode=new URLSearchParams(window.location.search).get('picker');
const compactImagePicker=pickerMode==='compact-image';
const imagePicker=pickerMode==='images'||compactImagePicker;
const alignedPosturePicker=!imagePicker&&pickerMode!=='original-icons';
function pickerRow(i){
 const m=moves[i];
 const frame=illustrations[i].frames[0];
 const label=compactImagePicker&&i===5?'90/90 椅上':imagePicker?pickerShortNames[i]:m.name;
 const image=!imagePicker?'':`<img class="picker-thumb" src="${assetUrl(frame.webp||frame.file)}" width="40" height="26" decoding="async" alt="">`;
 const accessible=label===m.name?m.name:`${label}，${m.name}`;
 return `<li><button type="button" data-picker-move="${i}" aria-label="${esc(accessible)}" aria-haspopup="dialog" aria-controls="practice-picker">${image}<span class="picker-name">${label}</span>${compactImagePicker?'':'<span class="picker-arrow" aria-hidden="true">›</span>'}</button></li>`;
}
function postureBlock(group){
 return `<section class="picker-group" aria-labelledby="posture-${group.id}"><h3 id="posture-${group.id}"${compactImagePicker?' class="sr-only"':''}>${compactImagePicker?'':postureGlyph(group.id)}<span>${group.label}</span></h3><ul>${group.indices.map(pickerRow).join('')}</ul></section>`;
}
function postureList(){
 const [seated,lying,kneeling]=postureGroups;
 return `<div class="inline-postures${compactImagePicker?' compact-image-postures':alignedPosturePicker?' aligned-postures':''}" role="region" aria-label="依姿勢找動作"><div class="posture-left">${postureBlock(seated)}${postureBlock(kneeling)}</div><div class="posture-right">${postureBlock(lying)}</div></div>`;
}
let pickerTrigger=null;
function pickerDetailImage(i){
 const f=illustrations[i].frames[0];
 return `<picture class="picker-detail-image">${f.webp?`<source type="image/webp" srcset="${assetUrl(f.webp)}">`:''}<img src="${assetUrl(f.file)}" width="${f.width}" height="${f.height}" alt="${esc(f.alt)}" decoding="async"></picture>`;
}
function pickPractice(i,trigger){
 const m=moves[i],dlg=$('#practice-picker');if(!m||draft||dlg.open)return;
 pickerTrigger=trigger;
 $('#practice-picker-title').textContent=m.name;
 $('#practice-picker-content').innerHTML=`<div class="picker-detail">${pickerDetailImage(i)}<p>器材：${m.equipment}</p><div class="picker-detail-actions"><button type="button" data-detail="${i}">圖解</button><button type="button" class="primary" data-practice="${i}">開始</button></div><button type="button" class="text-btn" id="practice-picker-back">返回動作清單</button></div>`;
 dlg.showModal();
 $('#practice-picker-title').focus();
}
function closePracticePicker(restoreFocus=true){
 if(!restoreFocus)pickerTrigger=null;
 const dlg=$('#practice-picker');
 if(dlg.open)dlg.close();
}
$('#practice-picker').addEventListener('close',()=>{
 const trigger=pickerTrigger;pickerTrigger=null;
 if(trigger?.isConnected)trigger.focus();
});
function today(){
 const action=draft
  ? '<div class="practice-entry-actions"><button class="primary" id="begin">確認狀況，繼續上次</button><button class="text-btn" id="finish-draft">結束並補記</button></div>'
  : postureList();
 return `<section class="hero practice-entry" aria-labelledby="practice-entry-title">
  <div class="hero-copy">
   <div class="eyebrow">DAILY PRACTICE / 日常練習</div>
   <h1 id="practice-entry-title">感受每一次呼吸。</h1>
  </div>
  <div class="hero-art" aria-hidden="true"><div class="orb"><span>慢慢來</span></div></div>
 </section>
 <div class="practice-controls" id="single-practices" tabindex="-1">${action}</div>${practiceFooter()}`;
}
function sourceLinks(m){
 return m.officialSources?.length?`<p class="small source-list"><strong>文字來源：</strong>${m.officialSources.map(source=>`<a href="${source.url}" target="_blank" rel="noopener noreferrer">${source.label}</a>`).join(' · ')}</p>`:'';
}
function videoButton(m,index,extraClass=''){
 const start=m.sourceVideo?.start??m.time;
 if(!Number.isInteger(start))return '';
 return `<button type="button" class="${extraClass}" data-video="${index}">▶ ${m.name} ${Math.floor(start/60)}:${String(start%60).padStart(2,'0')}</button>`;
}
function supplementalVideoList(m,index){if(!m.supplementalVideos?.length)return '';const buttons=m.supplementalVideos.map((video,videoIndex)=>`<button data-supplemental-video="${index}:${videoIndex}">▶ ${video.kind} ${Math.floor(video.start/60)}:${String(video.start%60).padStart(2,'0')}</button>`).join('');if(m.supplementalVideos.length===1)return buttons;return `<details class="video-sources"><summary>其他專業影片（${m.supplementalVideos.length}）</summary><div class="source-video-list">${buttons}</div></details>`;}
function guideReferences(m,index){
 const video=videoButton(m,index);
 const reference=m.referenceVideo?`<button type="button" data-reference-video="${index}">▶ 姿勢參考影片 ${m.referenceVideo.duration}</button>`:'';
 const supplementary=supplementalVideoList(m,index);
 const caution=m.referenceVideo?'<p class="small muted">參考影片只協助辨識側躺與腿部位置，不表示兩支影片的目的或操作完全相同。</p>':'';
 const text=sourceLinks(m);
 if(!video&&!reference&&!supplementary&&!text)return '';
 return `<div class="guide-references">${video||reference||supplementary?`<p class="small"><strong>影片來源</strong></p><div class="actions">${video}${reference}${supplementary}</div>${caution}`:''}${text}</div>`;
}
// SVG exported from this app's installed lucide-react version. Keep inline for offline use.
const guideBadgeIcons=Object.freeze({
 breath:'<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-wind" aria-hidden="true" focusable="false"><path d="M12.8 19.6A2 2 0 1 0 14 16H2"></path><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"></path><path d="M9.8 4.4A2 2 0 1 1 11 8H2"></path></svg>',
 movement:'<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-move-diagonal" aria-hidden="true" focusable="false"><path d="M11 19H5v-6"></path><path d="M13 5h6v6"></path><path d="M19 5 5 19"></path></svg>',
 pace:'<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-timer" aria-hidden="true" focusable="false"><line x1="10" x2="14" y1="2" y2="2"></line><line x1="12" x2="15" y1="14" y2="11"></line><circle cx="12" cy="14" r="8"></circle></svg>',
 info:'<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-info" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>',
});
function instruction(m,context='guide'){const icons=context==='guide'?guideBadgeIcons:null;return `<div class="pill-row"><span class="badge">${icons?.[m.category==='基礎呼吸'?'breath':'movement']??''}${m.category}</span><span class="badge">${icons?.pace??''}${m.dose}</span><span class="badge">${icons?.info??''}${m.doseLabel}</span></div><p class="small muted">器材：${m.equipment}</p>${context==="session"?sourceLinks(m):""}${diagram(moves.indexOf(m),context)}<details class="written-steps"><summary>完整文字步驟</summary><ol>${m.steps.map(s=>`<li>${s}</li>`).join('')}</ol></details><p class="note">${m.cue}</p><p class="small muted">${m.note}</p>`;}
function guideCard(i,number=i+1){const m=moves[i];return `<article class="card guide-card" id="move-${i}"><div class="guide-number">0${number}</div><div><span class="eyebrow">${m.category}</span><h2>${m.name}</h2>${instruction(m)}<div class="actions"><button class="primary" data-practice="${i}">開始這個動作</button></div>${guideReferences(m,i)}<details><summary>留意與調整</summary><p>${safetyText}</p><p>若無法舒適仰躺、坐穩、側躺、跪地或手部承重，請跳過對應動作。本整理未提供另行驗證的退階或進階方案。</p></details></div></article>`;}
function supineGuide(number=1){const i=selectedSupineMove,m=moves[i];return `<article class="card guide-card supine-guide" id="move-3"><div class="guide-number">0${number}</div><div><span class="eyebrow">基礎呼吸 · 三種版本</span><h2>仰躺呼吸</h2><div class="variant-switcher" role="group" aria-label="選擇仰躺呼吸版本">${supineVariants.map(index=>`<button data-supine-variant="${index}" aria-pressed="${index===i}"><span>${moves[index].tag}</span>${moves[index].name}</button>`).join('')}</div><section class="variant-panel" aria-live="polite"><h3>${m.name}</h3>${instruction(m)}<div class="actions"><button class="primary" data-practice="${i}">開始這個版本</button></div>${guideReferences(m,i)}<details><summary>留意與調整</summary><p>${safetyText}</p><p>若無法舒適仰躺、使用椅面支撐或讓腳接觸牆面，請跳過該版本。本站不判定個別適用性。</p></details></section></div></article>`;}
function guide(){return `<div class="page-heading guide-page-heading"><h1>呼吸動作圖解</h1></div><div class="guide-grid">${guideCard(4,1)+supineGuide(2)+guideCard(0,3)+guideCard(1,4)+guideCard(2,5)}</div><section class="card" style="margin-top:24px"><h2>來源與核對</h2><p class="note">已核對：一般仰躺主要影片全片為仰躺屈膝、一手胸口與一手腹部；支撐式為頭部薄墊與雙側小腿置椅；骨盆式為雙腳踩牆、膝間小球與尾骨小幅抬離；坐姿主影片 0:42 起。補充影片的情境與姿勢可能不同。</p><p class="small muted">文字與示意圖依來源重新整理，非逐字稿或原片截圖；不代表個別動作評估。影片若失效，圖解、文字、計數與本機紀錄仍可使用。</p></section>${guideSources()}`;}
function painPicker(prefix,value){return `<fieldset><legend>${prefix==='before'?'開始前':prefix==='after'?'結束後':'現在'}疼痛程度（0–10）</legend><div class="pain-grid">${Array.from({length:11},(_,i)=>`<button type="button" data-pain="${prefix}" data-value="${i}" aria-label="${prefix==='before'?'開始前':prefix==='after'?'結束後':'現在'}疼痛 ${i} 分" aria-pressed="${i===value}">${i}</button>`).join('')}</div><div class="pain-endpoints"><span>0 完全不痛</span><span>10 最嚴重</span></div></fieldset>`;}
function painSlider(phase,value){
 const pending=value===null;
 const current=pending?'尚未選擇':value===0?'0 分｜完全不痛':value+' 分';
 const id='pain-'+phase;
 const label=phase==='before'?'開始前':'結束後';
 const hint=phase==='after'?'<p class="small muted" id="pain-after-hint">不痛可保留 0 分；按儲存才記錄。</p>':'';
 return `<fieldset><div class="pain-slider-heading"><label for="${id}">${label}疼痛程度（0–10）</label><span id="${id}-value">${current}</span></div><input id="${id}" class="pain-slider" type="range" min="0" max="10" step="1" value="${value??0}" aria-valuetext="${pending?'尚未選擇；滑桿位置 0 分':current}" ${hint?'aria-describedby="pain-after-hint"':''}><div class="pain-endpoints"><span>0 完全不痛</span><span>10 最嚴重</span></div>${hint}</fieldset>`;
}
function preflightPainPicker(value){return painSlider('before',value);}
function updatePainSlider(input,phase){
 if(view!==(phase==='before'?'preflight':'finish'))return;
 const value=input.valueAsNumber;
 if(!Number.isInteger(value)||value<0||value>10)return;
 const current=value===0?'0 分｜完全不痛':value+' 分';
 $('#pain-'+phase+'-value').textContent=current;
 input.setAttribute('aria-valuetext',current);
 if(phase==='before'){before=value;gate();}else{after=value;afterWarning();}
}
function updatePreflightPain(input){updatePainSlider(input,'before');}
function redFlags(prefix,value){return `<fieldset class="form-section"><legend>目前是否有任何以下警訊？</legend><p class="small muted">${redFlagText}。</p><div class="check-options"><button data-flags="${prefix}" data-value="no" aria-pressed="${value===false}">以上皆無</button><button data-flags="${prefix}" data-value="yes" aria-pressed="${value===true}">有任一警訊</button></div></fieldset>`;}
function preflight(){const resumeIndex=plannedMove===null&&draft?queueForRecord(draft)[draft.index]?.move:undefined;const selected=plannedMove===null?(resumeIndex===undefined?null:moves[resumeIndex]):moves[plannedMove];const setup=selected&&selected.id!=='supine-breath'?'<p class="small muted">先準備：'+esc(selected.equipment)+'</p>':'';return `<div class="narrow"><button class="back" data-tab="today">‹ 返回練習</button><div class="page-heading"><div class="eyebrow">CHECK IN / 開始前</div><h1>${selected?`準備${plannedMove===null?'續練':'練習'}「${selected.name}」`:'今天的身體，感覺如何？'}</h1><p class="muted">不痛可保留 0 分；有痛再調整。</p></div><section class="card">${preflightPainPicker(before)}${redFlags('before',flags)}<div class="form-section">${setup}<label class="check"><input id="fit-check" type="checkbox" aria-describedby="fit-context" ${fit?'checked':''}><span>我能舒服地採取這個姿勢。</span></label><p class="small muted" id="fit-context">有傷病或復健需求，請先向專業人員確認。</p></div><div id="gate-message" aria-live="polite"></div><button id="start" class="primary wide" disabled>${plannedMove===null?'繼續上次練習':'開始這個動作'}</button><button id="rest" class="text-btn wide">今天休息，留下紀錄</button></section><p class="note">${safetyText}</p></div>`;}
function gate(){const msg=$('#gate-message');if(!msg)return;let text='',cls='note';const increasing=draft&&before!==null&&before>draft.painBefore;if(flags===true||before>=6){text='先停止訓練。請諮詢醫師或物理治療師；本次只記錄休息。';cls+=' blocked';}else if(before>3||increasing){text='今天先休息或與專業人員討論較輕鬆的方式。本影片未提供已驗證的退階流程，暫不啟動練習。';cls+=' warning';}else if(before!==null&&flags===false){text='依今天的回報，可進一步確認姿勢與適用方式。這不代表已判定動作適合你。';}msg.className=text?cls:'';msg.textContent=text;$('#start').disabled=!(before!==null&&before<=3&&flags===false&&fit&&!increasing);}
function currentQueue(){return queueForRecord(session);}
function current(){return currentQueue()[session.index];}
function sideLabel(q){if(q.move!==1)return q.side;return session.counts[session.index]%2===0?'左手向前 · 右腳向後':'右手向前 · 左腳向後';}
function reachedTarget(q,n){return q.target===null?n>0:n>=q.target;}
function countDisplay(q,n){return q.target===null?`${n} ${moves[q.move].unit}`:`${n} / ${q.target}`;}
function sessionPage(){const items=currentQueue(),q=current(),m=moves[q.move],n=session.counts[session.index],done=reachedTarget(q,n),isBreath=q.target===null||q.move===2;return `<div class="session-top"><span>${session.mode==='single'?'單項練習':'續練'} · 第 ${session.index+1} / ${items.length} 段</span><button class="danger" id="end-session">結束並記錄</button></div><div class="progress" aria-label="練習進度"><i style="width:${session.index/items.length*100}%"></i></div><div class="page-heading"><div class="eyebrow">${m.category} / ${m.tag}</div><h1>${m.name}</h1></div><div class="session-grid"><div class="counter-panel"><span id="side-label" class="badge">${sideLabel(q)}</span><div class="counter"><span id="count">${n}</span>${q.target===null?`<small> ${m.unit}</small>`:`<small> / ${q.target}</small>`}</div><p class="muted">${q.target===null?'每完成一次自然吸氣＋吐氣，再點一下；沒有目標次數':q.move===2?'每完成一次吸氣＋吐氣，再點一下':q.move===1?'每滑出再返回，點一下；左右交替':'每完成一次前後往返，再點一下'}</p><button id="increment" class="primary count-button" ${session.paused||n>=(q.target??999)?'disabled':''}>${isBreath?'＋ 記一次呼吸':'＋ 記一次動作'}</button><div class="actions"><button id="undo" ${session.paused||n===0?'disabled':''}>撤回一次</button><button id="pause">${session.paused?'繼續練習':'暫停'}</button></div><p class="status-label" id="session-status" role="status">${session.paused?'已暫停，計數不會增加':q.target===null?(n?'已記下實際次數；準備好即可結束':'不趕速度，依自己的節奏'):done?'已達這段示範量，可進入下一段':'不趕速度，依自己的節奏'}</p><button id="next" class="wide accent" ${session.paused||!done?'disabled':''}>${session.index===items.length-1?'完成並填寫感受':'完成這段，下一段'}</button><button id="skip" class="text-btn wide">跳過這段（不算完成）</button></div><section class="card"><h2>動作提醒</h2>${instruction(m,'session')}${videoButton(m,q.move,'wide')}${m.referenceVideo?`<button class="wide" data-reference-video="${q.move}" style="margin-top:10px">▶ 姿勢參考影片 ${m.referenceVideo.duration}</button>`:''}<p class="small muted" style="margin-top:14px">手動計數不會驗證動作品質。依身體狀況停止，不必追求來源中的次數。</p></section></div><p class="note warning">${safetyText}</p><div class="stop-row"><button id="report" class="danger">疼痛／不適回報</button><button id="stop-now" class="danger">不舒服，立即停止</button></div>`;}
function updateCounter(){const q=current(),n=session.counts[session.index],done=reachedTarget(q,n);$('#count').textContent=n;$('#side-label').textContent=sideLabel(q);$('#increment').disabled=session.paused||n>=(q.target??999);$('#undo').disabled=session.paused||n===0;$('#next').disabled=session.paused||!done;$('#pause').textContent=session.paused?'繼續練習':'暫停';$('#session-status').textContent=session.paused?'已暫停，計數不會增加':q.target===null?(n?'已記下實際次數；準備好即可結束':'不趕速度，依自己的節奏'):done?'已達這段示範量，可進入下一段':'不趕速度，依自己的節奏';}
function finishPage(){const items=currentQueue();return `<div class="narrow"><div class="page-heading"><div class="eyebrow">CHECK OUT / 結束後</div><h1>${session.kind==='rest'?'休息，也是一種照顧。':'把今天的感受留下來。'}</h1><p class="muted">${session.kind==='rest'?'今天沒有開始練習。':'已保留實際計數；跳過與提早停止不會算成完成。'}</p></div><section class="card">${session.kind==='practice'?`<div class="note">${items.map((q,i)=>`${moves[q.move].name}（${q.side}）：${countDisplay(q,session.counts[i])}${session.skipped[i]?'，已跳過':''}`).join('<br>')}</div>`:''}${painSlider('after',after)}<div id="after-warning" aria-live="polite"></div><div class="form-section"><label for="notes">今天的感受 <span class="muted small">（選填）</span></label><textarea id="notes" maxlength="500" placeholder="例如：某個姿勢不舒服、今天想休息">${esc(session.notes||'')}</textarea></div><p class="small muted">${session.stopReason?`結束原因：${esc(session.stopReason)}`:session.mode==='single'?'已完成這次單項練習。':'已完成這次練習。'}</p><div class="checkout-record-actions"><button id="save" class="primary wide" ${after===null?'disabled':''}>儲存今天的紀錄</button><button type="button" class="text-btn wide" id="skip-record">這次不儲存</button></div><div id="save-error" role="alert"></div><dialog id="discard-record-dialog" aria-labelledby="discard-record-title" aria-describedby="discard-record-detail"><h2 id="discard-record-title">這次不儲存？</h2><p id="discard-record-detail">本次練習、分數和備註不會記進歷史。已儲存的紀錄不受影響。</p><p id="discard-record-error" role="alert"></p><div class="actions"><button type="button" id="cancel-discard-record" autofocus>回到紀錄</button><button type="button" class="danger" id="confirm-discard-record">確認不儲存</button></div></dialog></section><p class="note">${safetyText}</p></div>`;}
function afterWarning(){const el=$('#after-warning');if(!el)return;let warning=after>=6?'請停止訓練，並建議諮詢醫師或物理治療師。':after!==null&&session.painBefore!==null&&after-session.painBefore>2?'疼痛比開始前增加超過 2 分。請停止，並與專業人員討論調整方式。':after>3?'目前疼痛超過 3 分。先休息，與專業人員討論較輕鬆的方式。':after!==null&&session.painBefore!==null&&after>session.painBefore?'疼痛比開始前增加，今天先停止練習；若持續不適，請諮詢專業人員。':'';el.className=warning?'note warning':'';el.textContent=warning;$('#save').disabled=after===null;}
function history(){return `<div class="page-heading"><div class="eyebrow">YOUR NOTES / 我的紀錄</div><h1>看見自己的節奏。</h1><p class="muted">只記錄實際發生的練習，不把次數當成療效。</p></div><div class="card"><div class="row"><h2>最近七天</h2><span class="badge">本機保存</span></div>${week()}</div><div class="section-head"><h2>練習與休息</h2><button id="export" ${logs.length?'':'disabled'}>匯出 JSON</button></div><section class="card">${logs.length?logs.slice().reverse().map(l=>{const items=queueForRecord(l),label=l.mode==='single'&&items.length===1?moves[items[0].move].name:'呼吸與身體控制練習',responseUrl=`/logs/body-response?source=breathing&linkedRecordId=${encodeURIComponent(`breathing:${l.id}`)}&label=${encodeURIComponent(label)}&observedOn=${encodeURIComponent(l.date??'')}`;return `<article class="log-item"><div class="log-head"><h3>${esc(l.date)}</h3><span class="badge">${l.kind==='rest'?'休息紀錄':l.stoppedEarly?'部分練習':l.skipped?.some(Boolean)?'已結束 · 含跳過':l.mode==='single'?'完成單項':'已完成'}</span></div><p>疼痛：${l.painBefore??'未填'} → ${l.painAfter??'未填'} / 10</p>${l.kind==='practice'?`<p>${items.map((q,i)=>`${moves[q.move].name} ${countDisplay(q,Number(l.counts?.[i]??0))}${l.skipped?.[i]?'（跳過）':''}`).join(' · ')}</p>`:''}${l.stopReason?`<p>原因：${esc(l.stopReason)}</p>`:''}${l.notes?`<p>${esc(l.notes)}</p>`:''}<a class="body-response-link" href="${responseUrl}">補記身體反應的精確位置</a></article>`;}).join(''):'<div class="empty"><div class="empty-symbol">◌</div><h3>你的第一筆紀錄，從今天開始。</h3><p class="muted">練習或休息後，留下身體的感受。</p><button class="primary" data-tab="today" style="margin-top:20px">回到練習</button></div>'}</section><details><summary>紀錄存在哪裡？</summary><p class="small muted">紀錄只存在此瀏覽器，不會上傳或跨裝置同步。無痕模式或清除網站資料可能使紀錄消失。可匯出 JSON 備份，目前不支援匯入。</p></details>`;}
function render(){stopGuideMotionPreview();updateNav();main.innerHTML=view==='today'?today():view==='guide'?guide():view==='history'?history():view==='preflight'?preflight():view==='session'?sessionPage():finishPage();if(view==='guide')mountRelatedGuideLink();if(view==='preflight')gate();if(view==='finish')afterWarning();}
function enterPreflight(move=null){
 if(move===null&&!draft){nav('today');notify('沒有未完成的練習。請選一個動作。');return;}
 const expected=draftIntent(draft);
 if(draft?.kind==='rest'){withUnchangedDraft(expected,()=>{session=draft;finish(draft.stopReason||'上次休息紀錄尚未完成');});return;}
 plannedMove=move;preflightDraftIntent=expected;before=0;flags=null;fit=false;view='preflight';render();window.scrollTo(0,0);main.focus({preventScroll:true});
}
function canStart(){return (plannedMove!==null||!!draft)&&before!==null&&before>=0&&before<=3&&flags===false&&fit&&(!draft||draft.kind==='rest'||before<=draft.painBefore);}
function beginSession(){if(!canStart())return;if(draft?.kind==='rest'){session=draft;finish(draft.stopReason||'上次休息紀錄尚未完成');return;}const selectedQueue=draft?null:queueForMove(plannedMove);session=draft?{...draft,paused:false,notes:draft.notes||'',checkIns:[...(draft.checkIns||[]),{at:new Date().toISOString(),pain:before}]}:{version:2,id:crypto.randomUUID(),kind:'practice',mode:'single',queue:selectedQueue,startedAt:new Date().toISOString(),painBefore:before,counts:selectedQueue.map(()=>0),skipped:selectedQueue.map(()=>false),index:0,paused:false,stoppedEarly:false,stopReason:'',checkIns:[]};if(session.index>=queueForRecord(session).length){finish(session.stopReason||'上次練習尚未填寫結束紀錄');return;}persistDraft();view='session';render();window.scrollTo(0,0);main.focus({preventScroll:true});}
function finish(reason=''){session.paused=true;session.stoppedEarly=session.kind==='practice'&&session.index<queueForRecord(session).length;session.stopReason=reason;after=0;persistDraft();view='finish';render();window.scrollTo(0,0);main.focus({preventScroll:true});}
function exportLogs(data=logs){const blob=new Blob([JSON.stringify({version:1,sourceVideo:VIDEO,exportedAt:new Date().toISOString(),logs:data},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`日常練習-${dateKey()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function save(){if(after===null)return;const record={...session,date:dateKey(),endedAt:new Date().toISOString(),painAfter:after,notes:$('#notes').value.trim()};let next=[...logs.filter(l=>l.id!==record.id),record];try{const latest=JSON.parse(localStorage.getItem(KEY)||'[]');if(!Array.isArray(latest)||latest.some(l=>!l||typeof l.id!=='string')||(latest.length>=MAX_BREATHING_LOGS&&!latest.some(l=>l.id===record.id)))throw new Error('invalid stored logs');next=[...latest.filter(l=>l.id!==record.id),record];localStorage.setItem(KEY,JSON.stringify(next));}catch{$('#save-error').innerHTML='<p class="note warning">儲存失敗，進度仍保留在畫面。請匯出備份，或釋放空間後再按儲存。</p><button id="export-pending">匯出含這次紀錄的備份</button>';$('#export-pending').onclick=()=>exportLogs(next);return;}logs=next;try{const stored=JSON.parse(localStorage.getItem(DRAFT)||'null');if(stored?.id===record.id)localStorage.removeItem(DRAFT);}catch{}session=null;draft=null;if(releaseSessionLock){releaseSessionLock();releaseSessionLock=null;}view='history';render();window.scrollTo(0,0);notify('已儲存。今天的練習到這裡就好。');}
function openDiscardRecord(){
 if(!session||view!=='finish')return;
 const dialog=$('#discard-record-dialog'),trigger=$('#skip-record');
 if(dialog.open)return;
 $('#discard-record-error').textContent='';
 dialog.addEventListener('close',()=>{if(trigger.isConnected)trigger.focus();},{once:true});
 dialog.showModal();
 $('#cancel-discard-record').focus();
}
function discardRecord(){
 const dialog=$('#discard-record-dialog');
 if(view!=='finish'||!session||!dialog?.open)return;
 const error=$('#discard-record-error');
 // Only the current lock holder may discard the exact persisted draft it saw.
 // Fail closed for unknown/corrupt/changed raw bytes, even with the same ID.
 if(!releaseSessionLock){error.textContent='無法確認本次暫存，未清除任何進度。';return;}
 try{
  const stored=localStorage.getItem(DRAFT);
  if(stored!==null&&stored!==JSON.stringify(session)){
   error.textContent='暫存已變更，未清除任何進度。請回到原分頁確認。';
   return;
  }
  if(stored!==null)localStorage.removeItem(DRAFT);
 }catch{error.textContent='無法清除本次暫存，進度仍保留，請再試一次。';return;}
 dialog.close();
 session=null;draft=null;after=null;plannedMove=null;preflightDraftIntent=null;
 releaseSessionLock();releaseSessionLock=null;
 nav('today');
 notify('這次未儲存，已回到練習。');
}
function showVideo({id,title,start=0,end=null},trigger){stopGuideMotionPreview();videoTrigger=trigger;if(session&&view==='session'){session.paused=true;persistDraft();updateCounter();}$('#video-title').textContent=title;$('#video-link').href=`https://www.youtube.com/watch?v=${id}${start?`&t=${start}s`:''}`;$('#video-frame').innerHTML=`<iframe title="${esc(title)}" src="https://www.youtube-nocookie.com/embed/${id}?${start?`start=${start}&`:''}${end?`end=${end}&`:''}playsinline=1&rel=0" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;$('#video-dialog').showModal();$('#close-video').focus();}
function openVideo(index,trigger){const m=index==='all'?null:moves[Number(index)],video=m?.sourceVideo;if(video){showVideo({id:video.id,title:video.title,start:video.start,end:video.end},trigger);return;}showVideo({id:VIDEO,title:m?m.name+'｜動作示範':'側躺前後滾動／四足跪對側滑動／跪姿推牆呼吸',start:m?.time||0,end:m?.end||null},trigger);}
function openSupplementalVideo(value,trigger){const [moveIndex,videoIndex]=value.split(':').map(Number),video=moves[moveIndex]?.supplementalVideos?.[videoIndex];if(video)showVideo(video,trigger);}
function openReferenceVideo(index,trigger){const m=moves[Number(index)],ref=m?.referenceVideo;if(!ref)return;showVideo({id:ref.id,title:`${m.name}｜姿勢參考影片`},trigger);}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-supplemental-video]');if(!b||b.disabled)return;e.stopImmediatePropagation();openSupplementalVideo(b.dataset.supplementalVideo,b);},true);
document.addEventListener('click',e=>{const b=e.target.closest('button[data-reference-video]');if(!b||b.disabled)return;e.stopImmediatePropagation();openReferenceVideo(b.dataset.referenceVideo,b);},true);
function closeVideo(){$('#video-frame').replaceChildren();$('#video-dialog').close();if(videoTrigger?.isConnected)videoTrigger.focus();}
function report(){session.paused=true;persistDraft();updateCounter();symptomPain=null;symptomFlag=null;$('#symptom-content').innerHTML=painPicker('symptom',null)+redFlags('symptom',null)+'<button id="submit-symptom" class="primary wide" disabled>確認回報</button>';$('#symptom-dialog').showModal();$('#close-symptom').focus();}
function stopForSymptom(){if(symptomFlag===true||(symptomPain!==null&&(symptomPain>3||symptomPain>session.painBefore))){session.checkIns.push({at:new Date().toISOString(),pain:symptomPain,redFlag:symptomFlag});$('#symptom-dialog').close();finish(symptomFlag===true?'練習中出現警訊':'練習中疼痛增加或超過 3 分');if(symptomPain!==null){after=symptomPain;render();}return true;}return false;}
function submitSymptom(){if(symptomPain===null||symptomFlag===null)return;session.checkIns.push({at:new Date().toISOString(),pain:symptomPain,redFlag:symptomFlag});$('#symptom-dialog').close();if(symptomFlag||symptomPain>3||symptomPain>session.painBefore){finish(symptomFlag?'練習中出現警訊':'練習中疼痛增加或超過 3 分');after=symptomPain;render();}else{persistDraft();notify('回報已保留。準備好再按「繼續練習」。');$('#pause').focus();}}
document.addEventListener('click',e=>{if(e.target.closest('.brand')){e.preventDefault();nav('today',e.target.closest('.brand'),e.detail===0);return;}const b=e.target.closest('button');if(!b||b.disabled)return;if(b.hasAttribute('data-wall-breath-toggle')){toggleGuideMotionPreview(b);return;}if(b.hasAttribute('data-wall-breath-restore')){const toggle=b.closest('figure').querySelector('[data-wall-breath-toggle]'),returnFocus=document.activeElement===b;stopGuideMotionPreview();if(returnFocus)toggle?.focus({preventScroll:true});return;}if(b.id==='practice-picker-close'||b.id==='practice-picker-back'){closePracticePicker();return;}if(b.dataset.pickerMove!==undefined){pickPractice(Number(b.dataset.pickerMove),b);return;}if(b.closest('#practice-picker')&&(b.dataset.detail!==undefined||b.dataset.practice!==undefined))closePracticePicker(false);if(b.dataset.tab){nav(b.dataset.tab,b,e.detail===0);return;}if(b.dataset.supineVariant!==undefined){selectedSupineMove=Number(b.dataset.supineVariant);render();$('[data-supine-variant="'+selectedSupineMove+'"]')?.focus({preventScroll:true});return;}if(b.dataset.detail!==undefined){const index=Number(b.dataset.detail);if(supineVariants.includes(index))selectedSupineMove=index;nav('guide');$(`#move-${supineVariants.includes(index)?3:index}`).scrollIntoView({block:'start'});return;}if(b.dataset.practice!==undefined){if(draft){notify('已有未結束的練習。請先續練或結束並記錄。');return;}enterPreflight(Number(b.dataset.practice));return;}if(b.dataset.figureKey){changeFigure(b);return;}if(b.dataset.enlarge!==undefined){openFigure(Number(b.dataset.enlarge),Number(b.dataset.frameIndex),b);return;}if(b.dataset.video!==undefined){openVideo(b.dataset.video,b);return;}if(b.dataset.pain){const value=Number(b.dataset.value),prefix=b.dataset.pain;if(prefix==='before')before=value;else if(prefix==='after')after=value;else symptomPain=value;if(prefix==='symptom'&&stopForSymptom())return;document.querySelectorAll(`[data-pain="${prefix}"]`).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(prefix==='before')gate();else if(prefix==='after')afterWarning();else $('#submit-symptom').disabled=symptomPain===null||symptomFlag===null;return;}if(b.dataset.flags){const value=b.dataset.value==='yes';if(b.dataset.flags==='before')flags=value;else symptomFlag=value;if(b.dataset.flags==='symptom'&&stopForSymptom())return;document.querySelectorAll(`[data-flags="${b.dataset.flags}"]`).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(b.dataset.flags==='before')gate();else $('#submit-symptom').disabled=symptomPain===null||symptomFlag===null;return;}switch(b.id){case'begin':enterPreflight();break;case'finish-draft':withUnchangedDraft(draftIntent(draft),()=>{if(draft){session=draft;finish('上次練習提早結束');}else{view='today';render();notify('上次練習已由其他分頁儲存。');}});break;case'start':withUnchangedDraft(preflightDraftIntent,()=>{if(!canStart()){enterPreflight(plannedMove);notify('暫存狀態已更新，請重新確認身體狀況。');return;}beginSession();});break;case'rest':withUnchangedDraft(preflightDraftIntent,()=>{if(draft){session=draft;session.checkIns=[...(session.checkIns||[]),{at:new Date().toISOString(),pain:before,redFlag:flags}];finish('本次確認後選擇休息，結束先前練習');}else{if(plannedMove===null){enterPreflight();return;}const selectedQueue=queueForMove(plannedMove);session={version:2,id:crypto.randomUUID(),kind:'rest',mode:'single',queue:selectedQueue,startedAt:new Date().toISOString(),painBefore:before,counts:selectedQueue.map(()=>0),skipped:selectedQueue.map(()=>false),index:0,checkIns:[],redFlag:flags};finish(flags?'開始前有警訊':before>3?'開始前疼痛超過 3 分':'今天選擇休息');}});break;case'increment':{const q=current(),limit=q.target??999;if(!session.paused&&session.counts[session.index]<limit){session.counts[session.index]++;persistDraft();updateCounter();}break;}case'undo':if(!session.paused&&session.counts[session.index]>0){session.counts[session.index]--;persistDraft();updateCounter();}break;case'pause':session.paused=!session.paused;persistDraft();updateCounter();break;case'next':case'skip':{const items=currentQueue();if(b.id==='next'&&(session.paused||!reachedTarget(current(),session.counts[session.index])))break;session.skipped[session.index]=b.id==='skip';session.index++;if(session.index===items.length)finish();else{persistDraft();render();window.scrollTo(0,0);main.focus({preventScroll:true});}break;}case'end-session':finish('自行提早結束');break;case'stop-now':finish('身體不適，立即停止');break;case'report':report();break;case'submit-symptom':submitSymptom();break;case'save':save();break;case'skip-record':openDiscardRecord();break;case'cancel-discard-record':$('#discard-record-dialog').close();break;case'confirm-discard-record':discardRecord();break;case'export':exportLogs();break;case'close-video':closeVideo();break;case'close-figure':closeFigure();break;case'zoom-figure':{const zoomed=$('#figure-stage').classList.toggle('is-zoomed');b.textContent=zoomed?'回到完整圖':'放大至 2 倍';b.setAttribute('aria-pressed',String(zoomed));break;}case'close-symptom':$('#symptom-dialog').close();$('#report').focus();break;}});
document.addEventListener('change',e=>{if(e.target.id==='fit-check'){fit=e.target.checked;gate();}else if(e.target.id==='pain-before'){updatePreflightPain(e.target);}else if(e.target.id==='pain-after'){updatePainSlider(e.target,'after');}});
document.addEventListener('input',e=>{if(e.target.id==='notes'){session.notes=e.target.value;persistDraft();}else if(e.target.id==='pain-before'){updatePreflightPain(e.target);}else if(e.target.id==='pain-after'){updatePainSlider(e.target,'after');}});
// 明確把鍵盤焦點留在圖解控制項；原生 dialog 同時隔離背景。
$('#figure-dialog').addEventListener('keydown',e=>{
 if(e.key!=='Tab')return;
 const controls=Array.from(e.currentTarget.querySelectorAll('button:not(:disabled), [tabindex="0"]'));
 const first=controls[0],last=controls[controls.length-1],active=document.activeElement;
 if(e.shiftKey&&active===first){e.preventDefault();last.focus();}
 else if(!e.shiftKey&&active===last){e.preventDefault();first.focus();}
});
$('#figure-dialog').addEventListener('cancel',e=>{e.preventDefault();closeFigure();});
$('#video-dialog').addEventListener('cancel',e=>{e.preventDefault();closeVideo();});
$('#symptom-dialog').addEventListener('cancel',()=>{$('#report')?.focus();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&session&&view==='session'){session.paused=true;persistDraft();updateCounter();}});
// 重開頁面只顯示暫存入口；不以 URL 或暫存直接進入練習。
if(relatedGuideAvailable&&location.hash==='#related-guide')view='guide';
render();
