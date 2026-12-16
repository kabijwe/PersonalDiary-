/* नाम English मा भए पनि लोगोमा नेपाली अक्षर: "Bikramaditya" → "बि", "Kabijwe" → "क" */
window.meroInitial=function(name){
  name=String(name||"").trim(); const dev=/^[\u0905-\u0914]|^[\u0915-\u0939][\u093c\u093e-\u094c\u094d]*/u.exec(name); if(dev) return dev[0];
  const w=name.toLowerCase().replace(/[^a-z]/g,""); if(!w) return "ब";
  const C=[["chh","छ"],["ksh","क्ष"],["gy","ज्ञ"],["bh","भ"],["ch","च"],["dh","ध"],["gh","घ"],["jh","झ"],["kh","ख"],["ph","फ"],["sh","श"],["th","थ"],["b","ब"],["c","क"],["d","द"],["f","फ"],["g","ग"],["h","ह"],["j","ज"],["k","क"],["l","ल"],["m","म"],["n","न"],["p","प"],["q","क"],["r","र"],["s","स"],["t","त"],["v","व"],["w","व"],["x","क्स"],["y","य"],["z","ज"]];
  const V=[["aa","ा","आ"],["ai","ै","ऐ"],["au","ौ","औ"],["ee","ी","ई"],["ii","ी","ई"],["oo","ू","ऊ"],["uu","ू","ऊ"],["a","","अ"],["i","ि","इ"],["u","ु","उ"],["e","े","ए"],["o","ो","ओ"]];
  let i=0,cons="";const c=C.find(([k])=>w.startsWith(k));if(c){cons=c[1];i=c[0].length;
    const c2=C.find(([k])=>w.startsWith(k,i)); if(c2&&/^[ryvwl]$/.test(c2[0])&&V.some(([k])=>w.startsWith(k,i+1))){cons+="्"+c2[1];i+=1;}}
  const v=V.find(([k])=>w.startsWith(k,i));
  if(!cons) return v?v[2]:"ब";
  return cons+(v?v[1]:"");
};
(() => {
const livePanchangText={};
const stripEnd=v=>v==null?"":String(v).replace(/^\s*समाप्ति\s*[:·]?\s*/,"");const endLabel=v=>{const t=stripEnd(v);return t?"समाप्ति "+t:""};const weekLabel=v=>{const t=String(v==null?"":v).replace(/^\s*हप्ता\s*/,"");return t?"हप्ता "+t:""};
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const KEY = "kabijwe.v1";
  const today = new Date();
  const state = load();
  let selectedCalendar = new Date(today.getFullYear(), today.getMonth(), 1);
  let selectedLocation = null, memoryImage = null, letterImage = null;
  let currentContext = {};
  state.locationHistory ||= [];
  state.reminders ||= [];
  ["entries","events","memories","templates"].forEach(k=>{if(!Array.isArray(state[k]))state[k]=[]});
  if(!state.settings||typeof state.settings!=="object")state.settings={};
  function getContextSnapshot(at=Date.now()){
    const now=at, p=nptP(now), read=id=>$("#"+id)?.textContent?.trim()||"";
    const wx=lsGet("kabijwe.weather")||{};
    const wxMatches=Number.isFinite(wx.lat)&&Number.isFinite(wx.lon)&&Math.abs(wx.lat-loc.lat)<0.05&&Math.abs(wx.lon-loc.lon)<0.05;
    const exactClock=format24Clock(now);
    const exactDate=nepaliNumber(`${pad2(p.d)} ${AD_MONTHS[p.m-1]} ${p.y}`);
    const planets=PX?.planetaryPositions?PX.planetaryPositions(now):[];
    const near=o=>o&&Number.isFinite(o.lat)&&Number.isFinite(loc.lat)&&Math.abs(o.lat-loc.lat)<0.02&&Math.abs(o.lon-loc.lon)<0.02;
    const fix=lsGet("kabijwe.location.fix"),addr=lsGet("kabijwe.location.address");
    return {
      wxExtra:wxMatches&&wx.extra?wx.extra:null,
      gpsFix:loc.mode==="gps"&&near(fix)?{altitude:fix.altitude,altitudeAccuracy:fix.altitudeAccuracy,heading:fix.heading,speed:fix.speed,accuracy:fix.accuracy,time:fix.time}:null,
      address:near(addr)?addr:null,terrainElevationM:wxMatches&&Number.isFinite(wx.elevation)?wx.elevation:null,
      capturedAt:now,capturedAtISO:new Date(now).toISOString(),nepalTime:exactClock,adDate:exactDate,
      bsDate:bsText()||read("timeBsDate"),weekday:WEEKDAYS[dayOfWeek(now)],weekNumber:`हप्ता ${nepaliNumber(isoWeekNumber(now))}`,
      tithi:read("pTithi")||livePanchangText.tithi||"",tithiEnd:read("pTithiEnd"),paksha:read("pPaksha")||livePanchangText.paksha||"",
      nakshatra:read("pNakshatra"),nakshatraPada:read("pNakshatraPada"),nakshatraEnd:read("pNakshatraEnd"),
      yoga:read("pYoga"),yogaEnd:read("pYogaEnd"),karana:read("pKarana"),karanaEnd:read("pKaranaEnd"),
      moonRashi:read("pMoonRashi"),sunRashi:read("pSunRashi"),lunarMonth:read("pLunarMonth"),ayana:read("pAyana"),
      ghadiPala:read("pGhadiPala"),sunrise:read("sunriseTime"),sunset:read("sunsetTime"),
      season:read("seasonName"),seasonDescription:read("seasonDesc"),planets,
      place:loc.name||read("placeName"),locationMode:modeLabel(),latitude:Number.isFinite(loc.lat)?loc.lat:null,
      longitude:Number.isFinite(loc.lon)?loc.lon:null,altitudeM:Number.isFinite(loc.elevation)?loc.elevation:(Number.isFinite(loc.altitude)?loc.altitude:null),accuracyM:Number.isFinite(loc.accuracy)?loc.accuracy:null,speedKmh:Number.isFinite(loc.speed)?loc.speed*3.6:null,
      weatherTemp:wxMatches?read("weatherTemp"):"",apparentTemperature:wxMatches&&Number.isFinite(wx.apparent)?wx.apparent:null,
      weatherCondition:wxMatches?read("weatherCondition"):"",humidity:wxMatches&&Number.isFinite(wx.hum)?wx.hum:null,
      windKmh:wxMatches&&Number.isFinite(wx.wind)?wx.wind:null,cloudCover:wxMatches&&Number.isFinite(wx.cloud)?wx.cloud:null,
      precipitation:wxMatches&&Number.isFinite(wx.precip)?wx.precip:null,weatherUpdated:wxMatches?read("weatherUpdated"):"",
      weatherFetchedAt:wxMatches?(wx.fetched||null):null,weatherCode:wxMatches&&Number.isFinite(wx.code)?wx.code:null,
      windDirection:wxMatches?wx.windDirection:null,windGustKmh:wxMatches?wx.gust:null,pressureHpa:wxMatches?wx.pressure:null,
      dewPointC:wxMatches?wx.dewPoint:null,visibilityM:wxMatches?wx.visibility:null,tempMin:wxMatches?wx.tempMin:null,
      tempMax:wxMatches?wx.tempMax:null,rainProbability:wxMatches?wx.rainProbability:null,usAqi:wxMatches?wx.aqi:null,
      pm25:wxMatches?wx.pm25:null,uvIndex:wxMatches?wx.uv:null,elevationM:wxMatches?wx.elevation:null,timezone:wxMatches?wx.timezone:"Asia/Kathmandu",
      sunrise:wxMatches?(wx.sunrise||read("sunriseTime")):read("sunriseTime"),sunset:wxMatches?(wx.sunset||read("sunsetTime")):read("sunsetTime"),suggestion:wxMatches?wx.suggestion:""
    };
  }
  function updateCurrentContextFromUI(){currentContext=getContextSnapshot();}
  function formatContextLineFull(ctx){if(!ctx)return"";const parts=[];if(ctx.bsDate&&!/लोड|उपलब्ध छैन/.test(ctx.bsDate))parts.push(ctx.bsDate);if(ctx.tithi&&ctx.tithi!=="—"&&!/गणना/.test(ctx.tithi))parts.push(ctx.tithi);if(ctx.place&&!/अनुमति|लोड/.test(ctx.place))parts.push(ctx.place);if(ctx.weatherTemp&&ctx.weatherTemp!=="--°")parts.push(ctx.weatherTemp+(ctx.weatherCondition&&!/स्थान/.test(ctx.weatherCondition)?" · "+ctx.weatherCondition:""));if(ctx.altitudeM!=null)parts.push("उचाइ "+Math.round(ctx.altitudeM)+" m");return parts.filter(Boolean).join(" · ");}
  function contextStampHTMLFull(ctx){
    if(!ctx)return '<div class="context-stamp-row">समय, पञ्चाङ्ग, स्थान र मौसम विवरण उपलब्ध छैन।</div>';
    const clean=x=>x===null||x===undefined||x===""||x==="—"?"":String(x);
    const time=x=>{const s=clean(x);return s.includes("T")?nepaliNumber(s.slice(11,16)):s};
    const date=[ctx.adDate,ctx.bsDate,ctx.weekday,ctx.weekNumber?weekLabel(ctx.weekNumber):""].filter(Boolean).join(" · ");
    const panchang=[
      ctx.tithi&&"तिथि "+[ctx.tithi,ctx.paksha,ctx.tithiEnd&&endLabel(ctx.tithiEnd)].filter(Boolean).join(" "),
      ctx.nakshatra&&"नक्षत्र "+[ctx.nakshatra,ctx.nakshatraPada,ctx.nakshatraEnd&&endLabel(ctx.nakshatraEnd)].filter(Boolean).join(" "),
      ctx.yoga&&"योग "+ctx.yoga+(ctx.yogaEnd?" · "+endLabel(ctx.yogaEnd):""),
      ctx.karana&&"करण "+ctx.karana+(ctx.karanaEnd?" · "+endLabel(ctx.karanaEnd):""),
      ctx.moonRashi&&"चन्द्र राशि "+ctx.moonRashi,ctx.sunRashi&&"सूर्य राशि "+ctx.sunRashi,
      ctx.lunarMonth&&"चन्द्रमास "+ctx.lunarMonth,ctx.ayana&&"अयन "+ctx.ayana,
      ctx.ghadiPala&&"घडी/पला "+ctx.ghadiPala,
      (ctx.sunrise||ctx.sunset)&&"सूर्योदय/सूर्यास्त "+[time(ctx.sunrise),time(ctx.sunset)].filter(Boolean).join(" / "),
      ctx.season&&"ऋतु "+ctx.season+(ctx.seasonDescription?" · "+ctx.seasonDescription:"")
    ].filter(Boolean).join(" · ");
    const planets=(ctx.planets||[]).map(g=>g.name+" "+g.rashi+" "+g.degreeText+(g.retrograde?" (वक्री)":" (मार्गी)")).join(" · ");
    const coords=ctx.latitude!=null&&ctx.longitude!=null?nepaliNumber(Number(ctx.latitude).toFixed(5))+", "+nepaliNumber(Number(ctx.longitude).toFixed(5)):"";
    const gps=[
      ctx.place,ctx.locationMode,coords,ctx.altitudeM!=null?"उचाइ "+nepaliNumber(Math.round(ctx.altitudeM))+"m":"",
      ctx.accuracyM!=null?"शुद्धता ±"+nepaliNumber(Math.round(ctx.accuracyM))+"m":"",
      ctx.speedKmh!=null?"गति "+nepaliNumber(Number(ctx.speedKmh).toFixed(1))+" km/h":"",ctx.timezone
    ].filter(Boolean).join(" · ");
    const weather=[
      [ctx.weatherTemp,ctx.weatherCondition].filter(Boolean).join(" "),
      ctx.apparentTemperature!=null?"महसुस "+nepaliNumber(ctx.apparentTemperature)+"°":"",
      Number.isFinite(ctx.tempMin)&&Number.isFinite(ctx.tempMax)?"न्यून/अधिक "+nepaliNumber(Math.round(ctx.tempMin))+"°/"+nepaliNumber(Math.round(ctx.tempMax))+"°":"",
      ctx.humidity!=null?"आर्द्रता "+nepaliNumber(ctx.humidity)+"%":"",
      ctx.windKmh!=null?"हावा "+nepaliNumber(ctx.windKmh)+" km/h"+(ctx.windDirection!=null?" · दिशा "+nepaliNumber(Math.round(ctx.windDirection))+"°":""):"",
      ctx.windGustKmh!=null?"झोक्का "+nepaliNumber(ctx.windGustKmh)+" km/h":"",
      ctx.precipitation!=null?"वर्षा "+nepaliNumber(ctx.precipitation)+"mm":"",
      ctx.rainProbability!=null?"सम्भावना "+nepaliNumber(Math.round(ctx.rainProbability))+"%":"",
      ctx.cloudCover!=null?"बादल "+nepaliNumber(ctx.cloudCover)+"%":"",
      ctx.pressureHpa!=null?"चाप "+nepaliNumber(Math.round(ctx.pressureHpa))+"hPa":"",
      ctx.dewPointC!=null?"शीत "+nepaliNumber(Math.round(ctx.dewPointC))+"°":"",
      ctx.visibilityM!=null?"दृश्यता "+nepaliNumber((ctx.visibilityM/1000).toFixed(1))+"km":"",
      ctx.usAqi!=null?"AQI "+nepaliNumber(Math.round(ctx.usAqi))+" ("+aqiCategory(ctx.usAqi)+")":"",
      ctx.pm25!=null?"PM2.5 "+nepaliNumber(Math.round(ctx.pm25)):"",
      ctx.uvIndex!=null?"UV "+nepaliNumber(Number(ctx.uvIndex).toFixed(1)):""
    ].filter(Boolean).join(" · ");
    return '<div class="context-stamp-top">'+
      '<p class="context-disclaimer-line"><b>◷ समय</b> '+esc(ctx.nepalTime||"समय उपलब्ध छैन")+' · '+esc(date)+'</p>'+
      '<p class="context-disclaimer-line"><b>☾ पञ्चाङ्ग</b> '+esc(panchang||"विवरण उपलब्ध छैन")+'</p>'+
      '<p class="context-disclaimer-line"><b>✧ नवग्रह</b> '+esc(planets||"ग्रहस्थिति उपलब्ध छैन")+'</p>'+
      '<p class="context-disclaimer-line"><b>☼ मौसम तथा वातावरण</b> '+esc(weather||"विवरण उपलब्ध छैन")+'</p></div>'+
      '<div class="context-stamp-location"><p class="context-disclaimer-line"><b>⌖ स्थान तथा GPS</b> '+esc(gps||"GPS विवरण उपलब्ध छैन")+'</p></div>';
  }
  function contextLocationHTML(ctx){
    if(!ctx)return "";
    const coords=ctx.latitude!=null&&ctx.longitude!=null?nepaliNumber(Number(ctx.latitude).toFixed(6))+", "+nepaliNumber(Number(ctx.longitude).toFixed(6)):"";
    const details=[ctx.place,ctx.locationMode,coords,ctx.altitudeM!=null?"उचाइ "+nepaliNumber(Math.round(ctx.altitudeM))+" मिटर":"",ctx.accuracyM!=null?"GPS शुद्धता ±"+nepaliNumber(Math.round(ctx.accuracyM))+" मिटर":"",ctx.speedKmh!=null?"मेरो गति "+nepaliNumber(Number(ctx.speedKmh).toFixed(1))+" km/h":"",ctx.windKmh!=null?"हावा "+nepaliNumber(ctx.windKmh)+" km/h":"",ctx.timezone&&"समय क्षेत्र "+ctx.timezone].filter(Boolean).join(" · ");
    return '<p class="context-disclaimer-line"><b>⌖ स्थान तथा GPS</b> '+esc(details)+'</p>';
  }
  function contextDetailsHTMLFull(ctx){
    if(!ctx)return '<p>विवरण उपलब्ध छैन।</p>';
    const n=x=>x==null||x===""?"":nepaliNumber(x);
    const clock=x=>{if(!x)return "";const s=String(x);return s.includes("T")?n(s.slice(11,16)):s};
    const rows=[
      ["नेपाल समय",ctx.nepalTime],["ग्रेगोरियन मिति",ctx.adDate],["विक्रम संवत्",ctx.bsDate],["बार / हप्ता",[ctx.weekday,ctx.weekNumber].filter(Boolean).join(" · ").replace(/हप्ता हप्ता/g,"हप्ता")],
      ["तिथि / पक्ष / समाप्ति",[ctx.tithi,ctx.paksha,stripEnd(ctx.tithiEnd)].filter(Boolean).join(" · ")],["नक्षत्र / पाद / समाप्ति",[ctx.nakshatra,ctx.nakshatraPada,stripEnd(ctx.nakshatraEnd)].filter(Boolean).join(" · ")],
      ["योग / समाप्ति",[ctx.yoga,stripEnd(ctx.yogaEnd)].filter(Boolean).join(" · ")],["करण / समाप्ति",[ctx.karana,stripEnd(ctx.karanaEnd)].filter(Boolean).join(" · ")],
      ["चन्द्र राशि",ctx.moonRashi],["सूर्य राशि",ctx.sunRashi],["चन्द्रमास",ctx.lunarMonth],["अयन",ctx.ayana],
      ...((ctx.planets||[]).map(g=>["ग्रह · "+g.name,[g.rashi,g.degreeText,g.retrograde?"वक्री":"मार्गी"].filter(Boolean).join(" · ")])),
      ["घडी / पला",ctx.ghadiPala],["सूर्योदय / सूर्यास्त",[clock(ctx.sunrise),clock(ctx.sunset)].filter(Boolean).join(" / ")],["ऋतु",[ctx.season,ctx.seasonDescription].filter(Boolean).join(" · ")],
      ["स्थान",ctx.place],["स्थानको स्रोत",ctx.locationMode],["अक्षांश / देशान्तर",ctx.latitude!=null&&ctx.longitude!=null?n(Number(ctx.latitude).toFixed(6))+", "+n(Number(ctx.longitude).toFixed(6)):""],
      ["उचाइ",ctx.altitudeM!=null?n(Math.round(ctx.altitudeM))+" मिटर":""],["GPS शुद्धता",ctx.accuracyM!=null?"±"+n(Math.round(ctx.accuracyM))+" मिटर":""],["मेरो गति (GPS)",ctx.speedKmh!=null?n(Number(ctx.speedKmh).toFixed(1))+" km/h":""],["समय क्षेत्र",ctx.timezone],
      ["तापक्रम",ctx.weatherTemp],["महसुस हुने तापक्रम",ctx.apparentTemperature!=null?n(ctx.apparentTemperature)+"°C":""],["मौसम",ctx.weatherCondition],
      ["न्यूनतम / अधिकतम",[ctx.tempMin,ctx.tempMax].every(Number.isFinite)?n(Math.round(ctx.tempMin))+"° / "+n(Math.round(ctx.tempMax))+"°":""],["आर्द्रता",ctx.humidity!=null?n(ctx.humidity)+"%":""],
      ["हावाको गति / दिशा",ctx.windKmh!=null?n(ctx.windKmh)+" km/h"+(ctx.windDirection!=null?" · "+n(Math.round(ctx.windDirection))+"°":""):""],["हावाको झोक्का",ctx.windGustKmh!=null?n(ctx.windGustKmh)+" km/h":""],
      ["वर्षा / सम्भावना",[ctx.precipitation!=null?n(ctx.precipitation)+" mm":"",ctx.rainProbability!=null?n(Math.round(ctx.rainProbability))+"% सम्भावना":""].filter(Boolean).join(" · ")],
      ["बादल",ctx.cloudCover!=null?n(ctx.cloudCover)+"%":""],["चाप",ctx.pressureHpa!=null?n(Math.round(ctx.pressureHpa))+" hPa":""],["शीत बिन्दु",ctx.dewPointC!=null?n(Math.round(ctx.dewPointC))+"°":""],
      ["दृश्यता",ctx.visibilityM!=null?n((ctx.visibilityM/1000).toFixed(1))+" km":""],["US AQI",ctx.usAqi!=null?n(Math.round(ctx.usAqi))+" ("+aqiCategory(ctx.usAqi)+")":""],
      ["PM2.5",ctx.pm25!=null?n(Math.round(ctx.pm25))+" µg/m³":""],["UV Index",ctx.uvIndex!=null?n(Number(ctx.uvIndex).toFixed(1)):""],["आजको सुझाव",ctx.suggestion],
      ["मौसम अद्यावधिक",ctx.weatherUpdated],["रेकर्ड गरिएको (नेपाल समय)",ctx.nepalTime],["रेकर्डको ISO समय",ctx.capturedAtISO]
    ];
    const panchangEnd=15+(ctx.planets||[]).length, locationEnd=panchangEnd+7;
    const groups=[["समय तथा पञ्चाङ्ग",rows.slice(0,panchangEnd)],["स्थान तथा GPS",rows.slice(panchangEnd,locationEnd)],["मौसम तथा वातावरण",rows.slice(locationEnd)]];
    return '<div class="context-disclaimer">'+groups.map(([heading,items])=>{const facts=items.filter(r=>r[1]!==""&&r[1]!=null);return facts.length?'<p class="context-disclaimer-line"><b>'+esc(heading)+' — </b>'+facts.map(r=>esc(r[0])+': '+esc(r[1])).join(' · ')+'</p>':''}).join("")+'</div>';
  }

  // Simple context: only date, tithi, nakshatra, weather and place (full data stays saved in the entry).
  function simpleContextParts(ctx){if(!ctx)return [];const ok=v=>v!=null&&v!==""&&v!=="—"&&!/लोड|उपलब्ध छैन|गणना|अनुमति|पर्खँदै/.test(String(v));const p=[];
    const date=ok(ctx.bsDate)?ctx.bsDate:(ok(ctx.adDate)?ctx.adDate:"");if(date)p.push({k:"date",t:date});
    // "मंसिर कृष्ण पक्ष चतुर्दशी" — month from the BS date, then paksha and tithi, read as one phrase
    if(ok(ctx.tithi)){const mon=ok(ctx.bsDate)?(String(ctx.bsDate).trim().split(/\s+/)[1]||""):"";const pk=ok(ctx.paksha)?String(ctx.paksha).replace(/\s*पक्ष$/,"")+" पक्ष":"";p.push({k:"tithi",t:[mon,pk,ctx.tithi].filter(Boolean).join(" ")})}
    if(ok(ctx.nakshatra))p.push({k:"nakshatra",t:ctx.nakshatra+" नक्षत्र"});
    const temp=ok(ctx.weatherTemp)&&!/--/.test(ctx.weatherTemp)?ctx.weatherTemp:"",cond=ok(ctx.weatherCondition)&&!/स्थान|सेवा/.test(ctx.weatherCondition)?ctx.weatherCondition:"";if(temp||cond)p.push({k:"weather",t:[temp,cond].filter(Boolean).join(" ")});
    if(ok(ctx.place))p.push({k:"place",t:ctx.place});return p}
  function contextStampHTML(ctx){const p=simpleContextParts(ctx);return p.length?'<div class="context-simple">'+p.map(x=>'<span class="ctx-'+x.k+'">'+esc(x.t)+'</span>').join('<i class="ctx-sep" aria-hidden="true"> · </i>')+'</div>':""}
  function formatContextLine(ctx){return simpleContextParts(ctx).map(x=>x.t).join(" · ")}
  function contextDetailsHTML(){return ""}
  // Opening paragraph for a new post: season, time of day, panchang, place, weather and a short reading of the day.
  function autoIntroText(ctx){ctx=ctx||{};const N=v=>nepaliNumber(v);const now=new Date();
    const hm=new Intl.DateTimeFormat("en-GB",{hour:"numeric",minute:"numeric",hourCycle:"h23",timeZone:"Asia/Kathmandu"}).format(now).split(":").map(Number);const h=hm[0],nowMin=h*60+hm[1];
    const when=h>=4&&h<6?"बिहानीपख":h>=6&&h<11?"बिहान":h>=11&&h<16?"दिउँसो":h>=16&&h<19?"साँझ":"राति";
    const bad=v=>v==null||v===""||/--|लोड|उपलब्ध|सेवा|गणना|अनुमति|पर्खँदै|—/.test(String(v));
    const season=String(ctx.season||"").replace(/^ऋतु\s*[·:：]?\s*/,"").trim();
    const feel={"वसन्त":"फूल फुल्ने न्यानो","ग्रीष्म":"गर्मी","वर्षा":"झरी पर्ने","शरद":"सफा आकाशको","हेमन्त":"चिसो","शिशिर":"कठ्याङ्ग्रिने जाडोको"}[season]||"";
    const out=[];out.push(season?season+" ऋतुको "+(feel?feel+" ":"")+when+"।":"आजको "+when+"।");
    // Panchang
    const tithi=bad(ctx.tithi)?"":ctx.tithi,paksha=bad(ctx.paksha)?"":ctx.paksha,month=bad(ctx.lunarMonth)?"":ctx.lunarMonth,nak=bad(ctx.nakshatra)?"":ctx.nakshatra;
    if(tithi||nak){const day=[month,paksha,tithi].filter(Boolean).join(" ");out.push("आज "+[day,nak?nak+" नक्षत्र":""].filter(Boolean).join(", ")+"।")}
    if(/पूर्णिमा/.test(tithi))out.push(h>=17||h<5?"पूर्णिमाको जून आकाशमा उज्यालो छरिरहेको छ।":"आज पूर्णिमा, साँझ पूर्ण जून उदाउनेछ।");
    else if(/औँसी|औंसी|अमावस्या/.test(tithi))out.push("औँसीको अँध्यारो रात, आकाशमा जून देखिँदैन।");
    else if(/एकादशी/.test(tithi))out.push("एकादशीको दिन।");
    // Place and weather
    const place=bad(ctx.place)?"":(String(ctx.place).split(",").map(x=>x.trim()).find(x=>x&&!/^(ward|वडा)\s*\d*|^\d+$/i.test(x))||"");const at=place?(/[A-Za-z]$/.test(place)?place+" मा":place+"मा"):"";
    const alt=Number.isFinite(ctx.altitudeM)&&ctx.altitudeM>0?" ("+N(Math.round(ctx.altitudeM))+" मिटर उचाइ)":"";
    const cond=bad(ctx.weatherCondition)?"":ctx.weatherCondition,temp=bad(ctx.weatherTemp)?"":ctx.weatherTemp;
    if(cond||temp){let w=(at?at+alt+" ":"")+(tithi||nak?"":"आज ")+[cond,temp?"तापक्रम "+temp:""].filter(Boolean).join(", ");
      const tNum=parseFloat(String(ctx.weatherTemp||"").replace(/[०-९]/g,d=>"०१२३४५६७८९".indexOf(d)));
      if(Number.isFinite(ctx.apparentTemperature)&&Number.isFinite(tNum)&&Math.abs(ctx.apparentTemperature-tNum)>=2)w+=" (महसुस "+N(Math.round(ctx.apparentTemperature))+"°C)";
      if(Number.isFinite(ctx.tempMin)&&Number.isFinite(ctx.tempMax))w+="; आजको न्यूनतम "+N(Math.round(ctx.tempMin))+"° र अधिकतम "+N(Math.round(ctx.tempMax))+"°";
      out.push(w+"।");
      const air=[];if(Number.isFinite(ctx.humidity))air.push(ctx.humidity>=85?"हावामा ओस धेरै छ (आर्द्रता "+N(ctx.humidity)+"%)":ctx.humidity<=35?"हावा सुक्खा छ (आर्द्रता "+N(ctx.humidity)+"%)":"आर्द्रता "+N(ctx.humidity)+"%");
      if(Number.isFinite(ctx.windKmh))air.push(ctx.windKmh<5?"हावा शान्त छ":ctx.windKmh<20?"हल्का हावा चलिरहेको छ":"हावा बेस्सरी चलिरहेको छ ("+N(Math.round(ctx.windKmh))+" km/h)");
      if(Number.isFinite(ctx.rainProbability)&&ctx.rainProbability>=40)air.push("पानी पर्ने सम्भावना "+N(Math.round(ctx.rainProbability))+"% छ");
      if(air.length)out.push(air.join(", ")+"।")}
    else if(at)out.push(at+alt+" छु।");
    // Sun
    const toMin=v=>{const m=String(v||"").match(/(?:T|^)(\d{1,2}):(\d{2})/);return m?Number(m[1])*60+Number(m[2]):null};const clock=v=>{const m=toMin(v);if(m==null)return "";const hh=Math.floor(m/60),mm=m%60;return periodWord(hh)+" "+N(hh%12||12)+":"+N(String(mm).padStart(2,"0"))};
    const sr=toMin(ctx.sunrise),ss=toMin(ctx.sunset);
    if(sr!=null&&ss!=null){if(nowMin<sr)out.push("सूर्योदय "+clock(ctx.sunrise)+" मा हुनेछ।");else if(nowMin<ss){const left=ss-nowMin;out.push("सूर्यास्त हुन "+(left>=60?N(Math.floor(left/60))+" घण्टा ":"")+N(left%60)+" मिनेट बाँकी छ।")}else out.push("घाम "+clock(ctx.sunset)+" मै अस्ताइसक्यो।")}
    // Advice
    if(Number.isFinite(ctx.usAqi)&&ctx.usAqi>150)out.push("हावाको गुणस्तर अस्वस्थ छ (AQI "+N(Math.round(ctx.usAqi))+"), बाहिर जाँदा मास्क लगाउनु राम्रो।");
    else if(Number.isFinite(ctx.usAqi)&&ctx.usAqi>100)out.push("हावाको गुणस्तर संवेदनशील व्यक्तिका लागि अलि अस्वस्थ छ (AQI "+N(Math.round(ctx.usAqi))+")।");
    if(Number.isFinite(ctx.uvIndex)&&ctx.uvIndex>=6&&h>=9&&h<16)out.push("घाम कडा छ, टोपी वा छाता बोक्नु राम्रो।");
    const tNow=parseFloat(String(ctx.weatherTemp||"").replace(/[०-९]/g,d=>"०१२३४५६७८९".indexOf(d)));if(Number.isFinite(tNow)&&tNow<=8)out.push("निकै चिसो छ, न्यानो लुगा लगाउनुहोस्।");
    return out.join(" ")+"\n\n"}
  function contextSummaryHTML(ctx){
    if(!ctx)return "";
    return contextStampHTML(ctx);
  }
  function load(){try{return JSON.parse(localStorage.getItem(KEY)) || {entries:[],events:[],memories:[],templates:[],settings:{}}}catch{return {entries:[],events:[],memories:[],templates:[],settings:{}}}}
  function persist(){try{localStorage.setItem(KEY,JSON.stringify(state));return true;}catch(error){console.error("Mero diary local save failed:",error);try{toast("स्थानीय भण्डारण भरिएको वा रोकिएको छ। ठूलो media backup गरी ठाउँ खाली गर्नुहोस्।");}catch{}return false;}}
  function persistQuiet(){try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch(error){console.warn("local save failed",error);return false}}
  // Older posts kept photos/videos inside localStorage (data: URLs); move them to IndexedDB so the 5 MB limit is not hit.
  function dataUrlToBlobSync(u){const c=u.indexOf(",");const head=u.slice(5,c);const type=head.split(";")[0]||"application/octet-stream";const body=u.slice(c+1);if(!/;base64/i.test(head))return new Blob([decodeURIComponent(body)],{type});const bin=atob(body);const out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return new Blob([out],{type})}
  async function moveInlineMediaToIDB(){let moved=0;for(const e of state.entries||[]){for(let i=0;i<(e.media||[]).length;i++){const m=e.media[i];if(!m||!m.data||!/^data:/.test(m.data))continue;try{const blob=dataUrlToBlobSync(m.data);e.media[i]=await storeMediaBlob(blob,m.name||"media",m.type||blob.type);moved++}catch(err){console.warn("media move failed",err)}}}return moved}
  async function freeLocalSpace(){let changed=false;try{if(await moveInlineMediaToIDB())changed=true}catch{}if(persistQuiet())return true;for(const e of state.entries||[]){const c=e.context;if(c&&(c.wxExtra||c.planets)){delete c.wxExtra;delete c.planets;changed=true}}return changed}
  setTimeout(async()=>{try{if(await moveInlineMediaToIDB())persistQuiet()}catch(err){console.warn("inline media move",err)}},3000);
  function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
  function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
  function dateText(d){return new Date(d+"T12:00:00").toLocaleDateString("ne-NP",{year:"numeric",month:"long",day:"numeric"})}
  function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2400)}
  function showPage(name){
    if(name==="diary")name="poetry";
    const target=$("#page-"+name);
    if(!target){toast("यो मेनु उपलब्ध छैन।");return}
    const diaryFab=$("#homeDiaryFab");if(diaryFab)diaryFab.hidden=!["home","poetry"].includes(name);
    $$(".page").forEach(p=>p.classList.toggle("active",p===target));
    $$("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===name));
    const sidebar=$("#sidebar");sidebar.classList.remove("open");sidebar.style.display="";
    if(name==="calendar"){renderCalendar();renderCalendarDetails();}
    if(name==="records"){renderLocationHistory();setTimeout(()=>historyMap?.invalidateSize(),180)}
    if(name==="poetry")renderDiary();
    if(name==="memories")renderMemories();
    if(name==="letterpad")renderTemplates();
    $("#main").scrollTop=0;window.scrollTo({top:0,behavior:"instant"});
  }
  $$("[data-page],[data-goto]").forEach(nav=>{
    nav.addEventListener("click",e=>{
      e.preventDefault();e.stopPropagation();
      showPage(nav.dataset.page||nav.dataset.goto);
    });
  });
  $$("[data-record-target]").forEach(b=>b.addEventListener("click",()=>$("#"+b.dataset.recordTarget).scrollIntoView({behavior:"smooth",block:"start"})));
  const sidebar=$("#sidebar"),menuToggle=$("#menuToggle");
  menuToggle.setAttribute("aria-expanded","false");
  menuToggle.addEventListener("click",e=>{
    e.preventDefault();e.stopPropagation();
    const opened=sidebar.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded",String(opened));
  });
  document.addEventListener("pointerdown",e=>{
    if(!sidebar.classList.contains("open"))return;
    if(sidebar.contains(e.target)||menuToggle.contains(e.target))return;
    sidebar.classList.remove("open");
    menuToggle.setAttribute("aria-expanded","false");
  },true);
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&sidebar.classList.contains("open")){
      sidebar.classList.remove("open");menuToggle.setAttribute("aria-expanded","false");
    }
  });
  $("#panchangMore").addEventListener("click",()=>{
    const panel=$("#panchangPanel"),expanded=panel.classList.toggle("expanded");
    $("#panchangMore").setAttribute("aria-expanded",String(expanded));
    $("#panchangMore").textContent=expanded?"कम विवरण देखाउनुहोस् ↑":"थप विवरण देखाउनुहोस् ↓";
  });
  /* =====================================================================
     समयको अनुभूति — time card
     Data flow:
       clock / weekday / Gregorian date  → Intl-free, computed from UTC+05:45 (Asia/Kathmandu)
       Bikram Sambat date                → Trisambat month file (validated + cached) → else clearly
                                           labelled local estimate
       Panchang, sunrise/sunset, ghadi   → KabijwePanchang engine (panchang.js), offline
       Weather                           → Open-Meteo (timeout, timestamp, stale-cache label)
     ===================================================================== */
  const NEPAL_TZ="Asia/Kathmandu";
  const PX=window.KabijwePanchang;
  const nepaliNumber=n=>String(n).replace(/\d/g,d=>"०१२३४५६७८९"[Number(d)]);
  const WEEKDAYS=["आइतबार","सोमबार","मङ्गलबार","बुधबार","बिहीबार","शुक्रबार","शनिबार"];
  const AD_MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const BS_MONTHS=["वैशाख","जेठ","असार","साउन","भदौ","असोज","कात्तिक","मंसिर","पुस","माघ","फागुन","चैत"];
  const LOCATIONS=[
    {id:"ktm",name:"काठमाडौँ",lat:27.7172,lon:85.3240},{id:"pkr",name:"पोखरा",lat:28.2096,lon:83.9856},
    {id:"brt",name:"विराटनगर",lat:26.4525,lon:87.2718},{id:"brj",name:"वीरगञ्ज",lat:27.0104,lon:84.8770},
    {id:"btl",name:"बुटवल",lat:27.7006,lon:83.4483},{id:"npj",name:"नेपालगञ्ज",lat:28.0500,lon:81.6167},
    {id:"dhg",name:"धनगढी",lat:28.6833,lon:80.6000},{id:"mhn",name:"महेन्द्रनगर",lat:28.9640,lon:80.1780},
    {id:"ddl",name:"डडेल्धुरा",lat:29.3000,lon:80.5833},{id:"jnk",name:"जनकपुर",lat:26.7288,lon:85.9260},
    {id:"drn",name:"धरान",lat:26.8125,lon:87.2790},{id:"hth",name:"हेटौँडा",lat:27.4287,lon:85.0322},
    {id:"bhr",name:"भरतपुर",lat:27.6833,lon:84.4333},{id:"jml",name:"जुम्ला",lat:29.2747,lon:82.1838},
    {id:"ilm",name:"इलाम",lat:26.9090,lon:87.9280},{id:"lmb",name:"लुम्बिनी",lat:27.4833,lon:83.2760}
  ];
  const LS_LOC="kabijwe.location", LS_SPEED="kabijwe.location.speed", LS_WX="kabijwe.weather", LS_BS="kabijwe.bsmonth.";
  const lsGet=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
  const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};

  /* ---------- Nepal time helpers ---------- */
  const nptP=ms=>PX.nptDateParts(ms);
  const pad2=n=>String(n).padStart(2,"0");
  const nptKey=ms=>{const p=nptP(ms);return `${p.y}-${pad2(p.m)}-${pad2(p.d)}`};
  function nptISO(){return nptKey(Date.now())}                        // today's date in Nepal, YYYY-MM-DD
  function dayOfWeek(ms){const p=nptP(ms);return new Date(Date.UTC(p.y,p.m-1,p.d)).getUTCDay()}
  function periodWord(h){return h>=4&&h<12?"बिहान":h>=12&&h<16?"दिउँसो":h>=16&&h<19?"साँझ":"राति"}
  function clock12(ms){const p=nptP(ms),h12=p.hh%12||12;return {text:`${nepaliNumber(h12)}:${nepaliNumber(pad2(p.mm))}`,word:periodWord(p.hh)}}
  function format24Clock(ms){const p=nptP(ms);return `${nepaliNumber(pad2(p.hh))}:${nepaliNumber(pad2(p.mm))}:${nepaliNumber(pad2(p.ss))}`;}
  function fmtClock(ms){if(ms==null)return "--:--";const c=clock12(ms);return `${c.text} ${c.word}`}
  const dayNo=ms=>{const p=nptP(ms);return Date.UTC(p.y,p.m-1,p.d)/864e5};
  // End times: add "भोलि/हिजो" when the date differs from today (Nepal time).
  function fmtEnd(ms,nowMs){
    const c=clock12(ms),diff=Math.round(dayNo(ms)-dayNo(nowMs)),p=nptP(ms);
    const day=diff===0?"":diff===1?"भोलि ":diff===-1?"हिजो ":`${nepaliNumber(p.d)} ${AD_MONTHS[p.m-1]} `;
    return `${day}${c.word} ${c.text}`;
  }
  function isoWeekNumber(ms){const p=nptP(ms),d=new Date(Date.UTC(p.y,p.m-1,p.d));d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));const y0=new Date(Date.UTC(d.getUTCFullYear(),0,1));return Math.ceil((((d-y0)/86400000)+1)/7)}
  function setText(id,v){const el=$("#"+id);if(el&&el.textContent!==v)el.textContent=v}
  function setServiceState(id,message,state="info"){const el=$("#"+id);if(el){el.textContent=message;el.dataset.state=state;}}

  /* ---------- Location (GPS only on click; manual always available) ---------- */
  const DEFAULT_LOC=LOCATIONS[0];
  let loc={mode:"default",id:DEFAULT_LOC.id,name:DEFAULT_LOC.name,lat:DEFAULT_LOC.lat,lon:DEFAULT_LOC.lon};
  (function restoreLocation(){
    const saved=lsGet(LS_LOC);
    if(saved&&saved.mode==="gps"&&Number.isFinite(saved.lat)&&Number.isFinite(saved.lon)&&Math.abs(saved.lat)<=90&&Math.abs(saved.lon)<=180){const savedSpeed=Number.isFinite(saved.speed)?saved.speed:lsGet(LS_SPEED);loc={mode:"gps",id:"",name:saved.name||"GPS स्थान",lat:saved.lat,lon:saved.lon,altitude:Number.isFinite(saved.altitude)?saved.altitude:null,accuracy:Number.isFinite(saved.accuracy)?saved.accuracy:null,speed:Number.isFinite(savedSpeed)?savedSpeed:null,elevation:Number.isFinite(saved.elevation)?saved.elevation:null};if(Number.isFinite(loc.speed))lsSet(LS_SPEED,loc.speed);return;}
    const hit=saved&&LOCATIONS.find(x=>x.id===saved.id);if(hit)loc={mode:"manual",id:hit.id,name:hit.name,lat:hit.lat,lon:hit.lon};
  })();
  function modeLabel(){return loc.mode==="gps"?"GPS बाट":loc.mode==="manual"?"हातले छानिएको":"पूर्वनिर्धारित (GPS होइन)"}
  function fillManualSelect(){
    const sel=$("#manualPlace");if(!sel)return;
    sel.innerHTML=`<option value="">— स्थान छान्नुहोस् —</option>`+LOCATIONS.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join("");
    sel.value=loc.mode==="manual"?loc.id:"";
  }

  /* ---------- Season (from the Bikram Sambat month, traditional Nepali reckoning) ---------- */
  function renderSeason(bsMonth){
    const s=bsMonth?PX.seasonForBsMonth(bsMonth):null;
    setText("seasonName",s?`ऋतु · ${s.name}`:"ऋतु");
    setText("seasonDesc",s?s.desc:"नेपाली मिति पर्खँदै…");
    $$("#seasonDetails > [data-season], #seasonChips [data-season]").forEach(c=>c.classList.toggle("current",!!s&&c.dataset.season===s.name));
  }

  /* ---------- Bikram Sambat date ---------- */
  let bs=null;              // {year,month,day,source:"trisambat"|"cache"|"estimate"}
  let bsKey="",bsSeq=0,bsFailed=false;
  function bsText(){return bs?`${nepaliNumber(bs.day)} ${BS_MONTHS[bs.month-1]} ${nepaliNumber(bs.year)}${bs.source==="estimate"?" (अनुमानित)":""}`:""}
  function validBs(b,adY){return b&&Number.isInteger(+b.year)&&Number.isInteger(+b.month)&&Number.isInteger(+b.day)&&
    +b.month>=1&&+b.month<=12&&+b.day>=1&&+b.day<=32&&(+b.year-adY===56||+b.year-adY===57)}
  function readBsCache(y,m){const c=lsGet(LS_BS+y+"-"+pad2(m));return c&&Date.now()-c.t<30*864e5&&Array.isArray(c.days)?c.days:null}
  async function fetchJson(url,{timeout=10000,retries=2}={}){
    let err;
    for(let i=0;i<=retries;i++){
      const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),timeout);
      try{
        const r=await fetch(url,{signal:ctl.signal,cache:"no-store",headers:{Accept:"application/json"}});
        if(!r.ok)throw Error("HTTP "+r.status);
        return await r.json();
      }catch(e){err=e;if(i<retries)await new Promise(r=>setTimeout(r,1200*(i+1)))}
      finally{clearTimeout(timer)}
    }
    throw err;
  }
  async function fetchBsMonth(y,m){
    const data=await fetchJson(`https://trisambat.com/api/v1/ad/${y}/${pad2(m)}.json`);
    if(!data||!Array.isArray(data.days))throw Error("unexpected Trisambat response");
    const days=data.days.filter(d=>d&&typeof d.ad==="string"&&d.bs&&validBs(d.bs,y)).map(d=>({ad:d.ad,y:+d.bs.year,m:+d.bs.month,d:+d.bs.day}));
    if(days.length<27)throw Error("Trisambat month incomplete");
    lsSet(LS_BS+y+"-"+pad2(m),{t:Date.now(),days});
    return days;
  }
  function applyBsFromDays(days,key,source){
    const hit=days.find(x=>x.ad===key);if(!hit)return false;
    bs={year:hit.y,month:hit.m,day:hit.d,source};return true;
  }
  async function loadBsDate(force=false){
    const now=Date.now(),key=nptKey(now),p=nptP(now),seq=++bsSeq;
    setServiceState("bsServiceStatus","वि.सं. मिति जाँच हुँदैछ…","loading");
    if(!force&&key===bsKey&&bs&&bs.source!=="estimate")return;
    bsKey=key;
    // 1) instant answer from a cached month (so offline works after one online visit)
    const cached=readBsCache(p.y,p.m);
    if(cached&&applyBsFromDays(cached,key,"cache")){bsFailed=false;renderDate();setServiceState("bsServiceStatus","वि.सं. cache बाट","success");}
    else {bs=null;renderDate();}
    // 2) live validated fetch (refreshes cache; also upgrades "cache" → "trisambat")
    try{
      const days=await fetchBsMonth(p.y,p.m);
      if(seq!==bsSeq)return;
      if(!applyBsFromDays(days,key,"trisambat"))throw Error("date "+key+" missing in response");
      // sanity check against the independent astronomical estimate: must be within ±2 days
      const est=PX.bsEstimate(now,12);
      if(est&&est.month===bs.month&&Math.abs(est.day-bs.day)>2)console.warn("BS cross-check differs",est,bs);
      bsFailed=false;setServiceState("bsServiceStatus","वि.सं. मिति सेवा सफल","success");
      if(p.d>=24){const n=new Date(Date.UTC(p.y,p.m,1));fetchBsMonth(n.getUTCFullYear(),n.getUTCMonth()+1).catch(()=>{})}
    }catch(e){
      if(seq!==bsSeq)return;
      console.warn("Bikram Sambat date:",e);
      setServiceState("bsServiceStatus","वि.सं. सेवा असफल · "+(e.message||"नेटवर्क समस्या")+" · अनुमानित मिति","warning");
      if(!bs||bs.source==="estimate"){
        const est=PX.bsEstimate(now,12);
        bs=est?{year:est.year,month:est.month,day:est.day,source:est.estimated===false?"table":"estimate"}:null;
      }
      bsFailed=true;
    }
    renderDate();refreshPanchang();
  }

  /* ---------- Date / clock rendering ---------- */
  function renderDate(){
    const now=Date.now(),p=nptP(now),c=clock12(now),wd=WEEKDAYS[dayOfWeek(now)];
    setText("clock",format24Clock(now));
    const currentTithi=pan?.tithi;
    setText("timeCardTitle",wd);
    const endMs=currentTithi?.endMs;
    const endClock=endMs?clock12(endMs):null;
    const tithiEnd=endMs?` तिथि · समाप्ति · ${endClock.word} ${endClock.text}`:"";
    const lunarMonth=currentTithi?(currentTithi.shukla?pan.lunarMonth.amanta:pan.lunarMonth.purnimanta):"";
    setText("timeTithi",currentTithi?`${lunarMonth} ${currentTithi.paksha} ${currentTithi.name}${tithiEnd}`:"पञ्चाङ्ग गणना हुँदैछ…");
    setText("timeAdDate",nepaliNumber(`${pad2(p.d)} ${AD_MONTHS[p.m-1]} ${p.y}`));
    setText("timeWeekNumber",`हप्ता ${nepaliNumber(isoWeekNumber(now))}`);
    const t=bsText();
    setText("timeBsDate",t||(bsFailed?"वि.सं. मिति उपलब्ध भएन":"नेपाली मिति लोड हुँदै…"));
    setText("todayDay",wd);setText("todayAd",nepaliNumber(`${pad2(p.d)} ${AD_MONTHS[p.m-1]}`));
    setText("todayBs",t||(bsFailed?"मिति उपलब्ध भएन":"नेपाली मिति लोड हुँदै…"));
    setText("todayNepali",`आजको दिन · ${t||wd}`);
    renderSeason(bs?bs.month:null);
    updateCurrentContextFromUI();
  }

  /* ---------- Panchang, sunrise/sunset, ghadi-pala ---------- */
  let solar=null,pan=null,panError=null;
  function computeSolar(now){
    const p=nptP(now),t=PX.sunTimes(p.y,p.m,p.d,loc.lat,loc.lon);
    solar=t.polar?{polar:t.polar}:{sunriseMs:t.sunriseMs,sunsetMs:t.sunsetMs};
  }
  function refreshPanchang(){
    const now=Date.now();
    try{
      computeSolar(now);
      pan=PX.panchang(now);
      // the traditional "day's" tithi is the one prevailing at sunrise
      pan.atSunrise=solar.sunriseMs?PX.panchang(solar.sunriseMs):null;
      panError=null;
    }catch(e){
      // Keep the last valid Panchang on screen if a refresh calculation briefly fails.
      // The next successful timed refresh or an explicit GPS update will replace it.
      panError=e;console.error("Panchang engine:",e);
    }
    renderPanchang();drawSun();renderGhadiPala();
  }
  function renderPanchang(){
    const now=Date.now();
    if(!pan){
      setServiceState("panchangServiceStatus","पञ्चाङ्ग गणना असफल","error");
      return;
    }
    const t=pan.tithi,n=pan.nakshatra,y=pan.yoga,k=pan.karana;
    setText("pTithi",t.name);livePanchangText.tithi=t.name;livePanchangText.paksha=t.paksha;
    setText("pPaksha",t.paksha);
    // Keep the live time-card line synchronized with the calculated current tithi.
    const endClock=clock12(t.endMs);
    const monthName=t.shukla?pan.lunarMonth.amanta:pan.lunarMonth.purnimanta;
    setText("timeTithi",`${monthName} ${t.paksha} ${t.name} तिथि · समाप्ति · ${endClock.word} ${endClock.text}`);
    const sr=pan.atSunrise&&pan.atSunrise.tithi.number!==t.number?` · सूर्योदयमा ${pan.atSunrise.tithi.name}`:"";
    setText("pTithiEnd",`समाप्ति ${fmtEnd(t.endMs,now)}${sr}`);
    setText("pNakshatra",n.name);
    setText("pNakshatraPada",`पाद ${nepaliNumber(n.pada)}`);
    setText("pNakshatraEnd",`समाप्ति ${fmtEnd(n.endMs,now)}`);
    setText("pYoga",y.name);setText("pYogaEnd",`समाप्ति ${fmtEnd(y.endMs,now)}`);
    setText("pKarana",k.name);setText("pKaranaEnd",`समाप्ति ${fmtEnd(k.endMs,now)}`);
    setText("pMoonRashi",pan.moonRashi.name);
    setText("pSunRashi",pan.sunRashi.name);
    const lm=pan.lunarMonth;
    setText("pLunarMonth",t.shukla?lm.amanta:lm.purnimanta);
    setText("pLunarNote",t.shukla?"अमान्त = पूर्णिमान्त":`पूर्णिमान्त · अमान्त ${lm.amanta}`);
    setText("pAyana",pan.ayana);
    setServiceState("panchangServiceStatus","पञ्चाङ्ग अफलाइन गणना सफल","success");
    renderPanchangSummary();
    // Retry control was removed; report BS availability in the status and date fields.
    updateCurrentContextFromUI();
  }
  function renderGhadiPala(){
    const el=$("#pGhadiPala");if(!el)return;
    let g=null;
    try{g=PX.ghadiPala(Date.now(),loc.lat,loc.lon)}catch{}
    if(!g){el.textContent="—";setText("pGhadiNote","सूर्योदय गणना उपलब्ध छैन");return}
    const ghadiText=`${nepaliNumber(g.ghadi)} घडी · ${nepaliNumber(g.pala)} पला`;
    el.textContent=ghadiText;setText("sunGhadiDetail",ghadiText);
    setText("pGhadiNote",`${g.which==="yesterday"?"हिजोको":"आजको"} सूर्योदय ${fmtClock(g.sunriseMs)} देखि · १ घडी = २४ मिनेट, १ पला = २४ सेकेन्ड`);
    renderPanchangSummary();
  }

  function renderPanchangSummary(){
    const el=$("#panchangSummaryText");if(!el||!pan)return;
    const t=pan.tithi,n=pan.nakshatra,y=pan.yoga,k=pan.karana,lm=pan.lunarMonth;
    const rows=[
      ["नक्षत्र",n?.name? n.name+" · पाद "+nepaliNumber(n.pada)+" · समाप्ति "+fmtEnd(n.endMs,Date.now()):""],
      ["योग",y?.name? y.name+" · समाप्ति "+fmtEnd(y.endMs,Date.now()):""],
      ["करण",k?.name? k.name+" · समाप्ति "+fmtEnd(k.endMs,Date.now()):""],
      ["चन्द्र राशि",pan.moonRashi?.name],
      ["सूर्य राशि",pan.sunRashi?.name],
      ["मास पद्धति",t?.shukla?"अमान्त = पूर्णिमान्त":(lm?.amanta?"पूर्णिमान्त · अमान्त "+lm.amanta:"")],
      ["अयन",pan.ayana],
      ["घडी · पला",$("#pGhadiPala")?.textContent?.trim()],
    ].filter(([,value])=>value);
    el.replaceChildren();
    rows.forEach(([label,value])=>{
      const row=document.createElement("span");row.className="panchang-row";
      if(label){
        const key=document.createElement("span");key.className="panchang-label";key.textContent=label;
        row.append(key);
      }
      const detail=document.createElement("span");detail.className="panchang-value";detail.textContent=value;
      row.append(detail);el.append(row);
    });
    renderCalendarDetails();
  }

  /* ---------- Live day/night solar cycle ---------- */
  function drawSun(){
    if(!solar||solar.polar){
      setText("sunriseTime","--:--");setText("sunsetTime","--:--");setText("sunriseDetail","उपलब्ध छैन");setText("sunsetDetail","उपलब्ध छैन");
      setText("sunStatus",solar&&solar.polar?(solar.polar==="day"?"सूर्य अस्त हुँदैन":"सूर्य उदाउँदैन"):"गणना हुँदैछ…");
      ["full-sun-path","elapsed-sun-path","sun-day-area"].forEach(id=>$("#"+id)?.setAttribute("d",""));
      $("#sun-marker")?.setAttribute("visibility","hidden");
      ["sunrise-marker","sunset-marker"].forEach(id=>$("#"+id)?.setAttribute("visibility","hidden"));
      return;
    }
    const sunrise=fmtClock(solar.sunriseMs),sunset=fmtClock(solar.sunsetMs);
    setText("sunriseTime",sunrise);setText("sunsetTime",sunset);setText("sunriseDetail",sunrise);setText("sunsetDetail",sunset);
    setText("sunrise-graph-time",sunrise);setText("sunset-graph-time",sunset);
    $("#sun-marker")?.setAttribute("visibility","visible");
    drawFullSunCycle();
    updateSolarPosition();
  }
  // Reference-style smooth 24-hour solar arc; actual sunrise/sunset are exact horizon crossings.
  function solarWaveGeometry(){
    const peakY=60,troughY=210,midY=(peakY+troughY)/2,amplitude=(troughY-peakY)/2;
    const horizonPhase=0.725;
    const sunriseParts=nptP(solar.sunriseMs),sunsetParts=nptP(solar.sunsetMs);
    const sunriseMins=sunriseParts.hh*60+sunriseParts.mm;
    const sunsetMins=sunsetParts.hh*60+sunsetParts.mm;
    const solarNoon=720;
    const horizonY=midY-amplitude*Math.cos(Math.PI*horizonPhase);
    const knotsT=[0,sunriseMins,solarNoon,sunsetMins,1440];
    const knotsU=[-1,-horizonPhase,0,horizonPhase,1];
    const slopes=[
      (knotsU[1]-knotsU[0])/(knotsT[1]-knotsT[0]),
      (knotsU[2]-knotsU[0])/(knotsT[2]-knotsT[0]),
      (knotsU[3]-knotsU[1])/(knotsT[3]-knotsT[1]),
      (knotsU[4]-knotsU[2])/(knotsT[4]-knotsT[2]),
      (knotsU[4]-knotsU[3])/(knotsT[4]-knotsT[3])
    ];
    const phaseAt=mins=>{
      const m=Math.max(0,Math.min(1440,mins));let i=0;
      while(i<knotsT.length-2&&m>knotsT[i+1])i++;
      const h=knotsT[i+1]-knotsT[i],t=(m-knotsT[i])/h,t2=t*t,t3=t2*t;
      return (2*t3-3*t2+1)*knotsU[i]+(t3-2*t2+t)*h*slopes[i]
        +(-2*t3+3*t2)*knotsU[i+1]+(t3-t2)*h*slopes[i+1];
    };
    const waveY=mins=>midY-amplitude*Math.cos(Math.PI*phaseAt(mins));
    return {waveY,horizonY,sunriseMins,sunsetMins};
  }
  function drawFullSunCycle(){
    if(!solar||solar.polar)return;
    const startX=8,endX=792,width=endX-startX;
    const {waveY,horizonY,sunriseMins,sunsetMins}=solarWaveGeometry();
    // Reference geometry: the whole 24-hour cycle spans the graph width.
    const xAt=m=>startX+(Math.max(0,Math.min(1440,m))/1440)*width;
    const horizon=$("#sun-horizon-line");
    if(horizon){horizon.setAttribute("x1",startX);horizon.setAttribute("x2",endX);horizon.setAttribute("y1",horizonY.toFixed(2));horizon.setAttribute("y2",horizonY.toFixed(2));}
    const night=$("#sun-night-bg");
    if(night){night.setAttribute("x",startX);night.setAttribute("width",width);night.setAttribute("y",horizonY.toFixed(2));night.setAttribute("height",(238-horizonY).toFixed(2));}
    const clip=$("#sun-above-horizon-rect");
    if(clip){clip.setAttribute("x",0);clip.setAttribute("width",800);clip.setAttribute("height",horizonY.toFixed(2));}

    // Full-day wave (midnight to midnight), plus a separate daylight fill.
    let fullD="",dayD="";
    for(let i=0;i<=720;i++){
      const mins=(i/720)*1440,x=xAt(mins),y=waveY(mins);
      fullD+=(i===0?"M ":" L ")+x.toFixed(2)+","+y.toFixed(2);
      if(i<=720*(sunsetMins-sunriseMins)/1440){
        const dayM=sunriseMins+(i/720)*(sunsetMins-sunriseMins);
        const dayX=xAt(dayM),dayY=waveY(dayM);
        dayD+=(i===0?"M ":" L ")+dayX.toFixed(2)+","+dayY.toFixed(2);
      }
    }
    // Re-sample the daylight arc independently so both intersections are exact.
    dayD="";
    for(let i=0;i<=360;i++){
      const mins=sunriseMins+(i/360)*(sunsetMins-sunriseMins),x=xAt(mins),y=waveY(mins);
      dayD+=(i===0?"M ":" L ")+x.toFixed(2)+","+y.toFixed(2);
    }
    $("#full-sun-path")?.setAttribute("d",fullD);
    $("#sun-day-area")?.setAttribute("d",dayD+" L "+xAt(sunsetMins).toFixed(2)+" "+horizonY.toFixed(2)+" L "+xAt(sunriseMins).toFixed(2)+" "+horizonY.toFixed(2)+" Z");

    const setMarker=(prefix,mins)=>{
      const x=xAt(mins);
      const dot=$("#"+prefix+"-dot"),tick=$("#"+prefix+"-tick");
      if(dot){dot.setAttribute("cx",x.toFixed(2));dot.setAttribute("cy",horizonY.toFixed(2));}
      if(tick){tick.setAttribute("x1",x.toFixed(2));tick.setAttribute("x2",x.toFixed(2));tick.setAttribute("y1",(horizonY-6).toFixed(2));tick.setAttribute("y2",(horizonY+6).toFixed(2));}
      $("#"+prefix+"-marker")?.setAttribute("visibility","visible");
    };
    setMarker("sunrise",sunriseMins);setMarker("sunset",sunsetMins);

    // Sunrise text sits to the left; sunset text sits to the right of each exact crossing.
    const placeIntersectionLabel=(prefix,x,side)=>{
      const time=$("#"+prefix+"-graph-time"),label=$("#"+prefix+"-graph-label");
      const textX=side==="left"?Math.max(8,x-16):Math.min(792,x+16);
      const anchor=side==="left"?"end":"start";
      [time,label].forEach(el=>{
        if(!el)return;
        el.setAttribute("x",textX.toFixed(2));
        el.setAttribute("text-anchor",anchor);
      });
      if(time)time.setAttribute("y",(horizonY-31).toFixed(2));
      if(label)label.setAttribute("y",(horizonY-10).toFixed(2));
    };
    placeIntersectionLabel("sunrise",xAt(sunriseMins),"left");
    placeIntersectionLabel("sunset",xAt(sunsetMins),"right");
  }
  function solarMinuteLabel(mins){
    const h=Math.floor(mins/60)%24,m=Math.floor(mins%60),h12=h%12||12;
    return nepaliNumber(h12)+":"+nepaliNumber(String(m).padStart(2,"0"))+" "+periodWord(h);
  }
  function updateSolarPosition(){
    if(!solar||solar.polar)return;
    const p=nptP(Date.now()),nowMins=p.hh*60+p.mm+p.ss/60;
    const startX=8,endX=792,width=endX-startX;
    const {waveY,sunriseMins,sunsetMins}=solarWaveGeometry();
    const visibleMins=Math.max(0,Math.min(1440,nowMins));
    const sunX=startX+(visibleMins/1440)*width,sunY=waveY(visibleMins);
    const fullPath=$("#full-sun-path")?.getAttribute("d")||"";
    $("#elapsed-sun-path")?.setAttribute("d",fullPath);
    const progress=$("#sun-progress-rect");
    if(progress){progress.setAttribute("x",startX);progress.setAttribute("width",Math.max(0,Math.min(width,sunX-startX)).toFixed(2));}
    const marker=$("#sun-marker");
    if(marker){marker.setAttribute("transform",`translate(${sunX.toFixed(2)} ${sunY.toFixed(2)})`);marker.setAttribute("visibility","visible");}
    const daytime=nowMins>=sunriseMins&&nowMins<=sunsetMins;
    setText("sunStatus",daytime?"अहिले दिनको समय":nowMins<sunriseMins?"सूर्योदय हुन बाँकी":"सूर्यास्त भइसकेको");
    setText("sunLiveClock",solarMinuteLabel(nowMins));
    const badge=$("#sunCardLiveText");if(badge)badge.textContent=solarMinuteLabel(nowMins);
  }
  /* ---------- Weather, air quality and reverse geocoding ---------- */
  const WX_TEXT={0:"सफा आकाश",1:"मुख्यतः सफा",2:"आंशिक बादल",3:"बादल लागेको",45:"कुहिरो",48:"बाक्लो कुहिरो",51:"हल्का झरी",53:"झरी",55:"घना झरी",56:"चिसो झरी",57:"चिसो झरी",61:"हल्का वर्षा",63:"वर्षा",65:"भारी वर्षा",66:"चिसो वर्षा",67:"चिसो वर्षा",71:"हल्का हिमपात",73:"हिमपात",75:"भारी हिमपात",77:"हिउँका कण",80:"छिटफुट वर्षा",81:"वर्षा",82:"भारी वर्षा",85:"हिउँ वर्षा",86:"भारी हिउँ वर्षा",95:"मेघगर्जन",96:"असिनासहित मेघगर्जन",99:"असिनासहित मेघगर्जन"};
  const WIND_DIRECTIONS=["उत्तर","उत्तरपूर्व","पूर्व","दक्षिणपूर्व","दक्षिण","दक्षिणपश्चिम","पश्चिम","उत्तरपश्चिम"];
  const windDirectionName=degrees=>Number.isFinite(degrees)?WIND_DIRECTIONS[Math.round(degrees/45)%8]:"";
  const aqiCategory=value=>!Number.isFinite(value)?"":value<=50?"राम्रो":value<=100?"मध्यम":value<=150?"संवेदनशील समूहका लागि अस्वस्थ":value<=200?"अस्वस्थ":value<=300?"अत्यन्त अस्वस्थ":"खतरनाक";
  function smartWeatherAdvice(w){
    const advice=[];
    if(Number.isFinite(w.aqi)&&w.aqi>100)advice.push("वायु प्रदूषणका कारण बाहिर निस्कँदा राम्रो फिट हुने मास्क लगाउनुहोस्");
    if(Number.isFinite(w.uv)&&w.uv>=8)advice.push("UV उच्च छ, दिउँसोको चर्को घामबाट जोगिनुहोस्");
    else if(Number.isFinite(w.uv)&&w.uv>=6)advice.push("बाहिर निस्कँदा टोपी र सनस्क्रिन प्रयोग गर्नुहोस्");
    if(Number.isFinite(w.visibility)&&w.visibility<2)advice.push("दृश्यता कम भएकाले सवारी चलाउँदा सावधानी अपनाउनुहोस्");
    if(Number.isFinite(w.rainProbability)&&w.rainProbability>=50)advice.push("बाहिर जाँदा छाता वा रेनकोट बोक्नुहोस्");
    if(Number.isFinite(w.tempMax)&&w.tempMax>=32)advice.push("हल्का सुती लुगा लगाउनुहोस् र पर्याप्त पानी पिउनुहोस्");
    else if(Number.isFinite(w.tempMin)&&w.tempMin<=10)advice.push("बिहान–बेलुका न्यानो लुगा लगाउनुहोस्");
    return advice.length?advice.slice(0,2).join("। ")+"।":"मौसम अनुकूल छ, सामान्य सावधानीसहित दिनचर्या अघि बढाउनुहोस्।";
  }
  let wxSeq=0;
  function showWeather(w,stale){
    setText("weatherTemp",Number.isFinite(w.temp)?nepaliNumber(Math.round(w.temp))+"°C":"--°");
    setText("weatherCondition",WX_TEXT[w.code]||"मौसम विवरण");
    const lines=[];
    const addMetric=(label,value)=>lines.push({label,value});
    if(Number.isFinite(w.tempMin)&&Number.isFinite(w.tempMax))addMetric("न्यूनतम / अधिकतम",nepaliNumber(Math.round(w.tempMin))+"° / "+nepaliNumber(Math.round(w.tempMax))+"°");
    if(Number.isFinite(w.rainProbability))addMetric("वर्षा सम्भावना",nepaliNumber(Math.round(w.rainProbability))+"%");
    if(Number.isFinite(w.apparent))addMetric("महसुस हुने",nepaliNumber(Math.round(w.apparent))+"°");
    if(Number.isFinite(w.hum))addMetric("आर्द्रता",nepaliNumber(Math.round(w.hum))+"%");
    if(Number.isFinite(w.wind))addMetric("हावा",nepaliNumber(Math.round(w.wind))+" km/h "+(windDirectionName(w.windDirection)||""));
    if(Number.isFinite(w.gust))addMetric("झोक्का",nepaliNumber(Math.round(w.gust))+" km/h");
    if(Number.isFinite(w.pressure))addMetric("चाप",nepaliNumber(Math.round(w.pressure))+" hPa");
    if(Number.isFinite(w.dewPoint))addMetric("शीत बिन्दु",nepaliNumber(Math.round(w.dewPoint))+"°");
    if(Number.isFinite(w.visibility))addMetric("दृश्यता",nepaliNumber((w.visibility/1000).toFixed(1))+" km");
    if(Number.isFinite(w.aqi))addMetric("US AQI",nepaliNumber(Math.round(w.aqi))+" ("+aqiCategory(w.aqi)+")");
    if(Number.isFinite(w.pm25))addMetric("PM२.५",nepaliNumber(Math.round(w.pm25))+" µg/m³");
    if(Number.isFinite(w.uv))addMetric("UV",nepaliNumber(w.uv.toFixed(1)));
    // Sunrise, sunset and day length are already shown in the dedicated solar-cycle section.
    const extra=$("#weatherExtra");
    if(extra)extra.innerHTML=lines.map((item,i)=>`<span class="weather-metric" data-index="${i}" data-label="${esc(item.label)}"><span class="weather-label">${esc(item.label)}</span><span class="weather-value">${esc(item.value)}</span></span>`).join("");
    const suggestion=$("#weatherSuggestion");
    if(suggestion){
      suggestion.hidden=!w.suggestion;
      suggestion.innerHTML=w.suggestion?`<span class="weather-suggestion-label">आजको सुझाव</span><span class="weather-suggestion-text">${esc(w.suggestion)}</span>`:"";
    }
    const when=w.time?nepaliNumber(w.time.slice(11,16)):fmtClock(w.fetched);
    setText("weatherUpdated",stale?"⚠ पुरानो मौसम · "+when+" को (इन्टरनेट/सेवा समस्या)":"अद्यावधिक "+when);
    renderCalendarDetails();
  }
  function nearestHourlyValue(hourly,field,clock){
    if(!hourly?.time?.length||!Array.isArray(hourly[field]))return null;
    let best=-1,delta=Infinity;
    hourly.time.forEach((t,i)=>{const d=Math.abs(Date.parse(t+"+05:45")-Date.parse(String(clock).slice(0,16)+":00+05:45"));if(Number.isFinite(d)&&d<delta){delta=d;best=i;}});
    return best>=0&&delta<=90*60e3&&Number.isFinite(hourly[field][best])?hourly[field][best]:null;
  }

  // Collect every extra weather/air value we can get for the current hour, today, tomorrow and the next hours.
  function buildWeatherExtra(dx,ax,clock){const out={};const H=dx?.hourly,D=dx?.daily;
    if(H?.time?.length){const now=[];["precipitation_probability","rain","showers","snowfall","snow_depth","pressure_msl","cloud_cover_low","cloud_cover_mid","cloud_cover_high","evapotranspiration","et0_fao_evapotranspiration","vapour_pressure_deficit","wind_speed_80m","wind_direction_80m","temperature_80m","soil_temperature_0cm","soil_temperature_6cm","soil_moisture_0_to_1cm","soil_moisture_3_to_9cm","uv_index_clear_sky","is_day","sunshine_duration","cape","freezing_level_height","shortwave_radiation","direct_radiation","diffuse_radiation"].forEach(f=>{const v=nearestHourlyValue(H,f,clock);if(v!=null)out[f]=v});
      const t0=Date.parse(String(clock||"").slice(0,16)+":00+05:45");const idx=H.time.findIndex(t=>Date.parse(t+"+05:45")>t0);
      if(idx>=0)out.next=H.time.slice(idx,idx+6).map((t,k)=>({time:t,temp:H.temperature_2m?.[idx+k],pp:H.precipitation_probability?.[idx+k],precip:H.precipitation?.[idx+k],code:H.weather_code?.[idx+k]}));
      // rain total for the rest of today
      const today=String(clock||"").slice(0,10);let rest=0,any=false;H.time.forEach((t,k)=>{if(t.slice(0,10)===today&&Date.parse(t+"+05:45")>t0&&Number.isFinite(H.precipitation?.[k])){rest+=H.precipitation[k];any=true}});if(any)out.restOfDayPrecip=Math.round(rest*10)/10}
    if(D?.time?.length){const pick=k=>{const o={};Object.keys(D).forEach(f=>{if(f!=="time"&&Array.isArray(D[f])&&D[f][k]!=null)o[f]=D[f][k]});o.date=D.time[k];return o};const today=String(clock||"").slice(0,10);let ti=D.time.indexOf(today);if(ti<0)ti=0;
      out.today=pick(ti);if(ti>0)out.yesterday=pick(ti-1);if(D.time.length>ti+1)out.tomorrow=pick(ti+1);
      out.week=D.time.slice(ti+1,ti+8).map((t,k)=>{const o=pick(ti+1+k);return {date:o.date,code:o.weather_code,min:o.temperature_2m_min,max:o.temperature_2m_max,pp:o.precipitation_probability_max,rain:o.precipitation_sum}})}
    const a=ax?.current;if(a){out.air={};["pm10","pm2_5","carbon_monoxide","nitrogen_dioxide","sulphur_dioxide","ozone","dust","aerosol_optical_depth","european_aqi","us_aqi","uv_index_clear_sky"].forEach(f=>{if(Number.isFinite(a[f]))out.air[f]=a[f]})}
    return out}
  async function loadWeather(){
    const seq=++wxSeq,{lat,lon}=loc;
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180){setText("weatherCondition","स्थानको निर्देशाङ्क मान्य छैन");return}
    setText("weatherCondition","मौसम लोड हुँदैछ…");
    setServiceState("weatherServiceStatus","मौसम लोड हुँदैछ…","loading");
    try{
      const base=`latitude=${lat}&longitude=${lon}&timezone=Asia%2FKathmandu`;
      const [d,air]=await Promise.all([
        fetchJson("https://api.open-meteo.com/v1/forecast?"+base+"&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover,precipitation,surface_pressure,dew_point_2m,visibility&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max,sunrise,sunset,uv_index_max&forecast_days=1",{timeout:12000,retries:1}),
        fetchJson("https://air-quality-api.open-meteo.com/v1/air-quality?"+base+"&current=us_aqi,pm2_5,uv_index&hourly=uv_index&forecast_days=1",{timeout:12000,retries:0}).catch(e=>{console.warn("Air quality:",e);return null;})
      ]);
      const [dx,ax]=await Promise.all([
        fetchJson("https://api.open-meteo.com/v1/forecast?"+base+"&hourly=temperature_2m,precipitation_probability,precipitation,rain,showers,snowfall,snow_depth,weather_code,pressure_msl,cloud_cover_low,cloud_cover_mid,cloud_cover_high,evapotranspiration,et0_fao_evapotranspiration,vapour_pressure_deficit,wind_speed_80m,wind_direction_80m,temperature_80m,soil_temperature_0cm,soil_temperature_6cm,soil_moisture_0_to_1cm,soil_moisture_3_to_9cm,uv_index_clear_sky,is_day,sunshine_duration,cape,freezing_level_height,shortwave_radiation,direct_radiation,diffuse_radiation&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,daylight_duration,sunshine_duration,uv_index_max,precipitation_sum,rain_sum,snowfall_sum,precipitation_hours,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,shortwave_radiation_sum,et0_fao_evapotranspiration&forecast_days=8&past_days=1",{timeout:12000,retries:0}).catch(e=>{console.warn("Weather extra:",e);return null}),
        fetchJson("https://air-quality-api.open-meteo.com/v1/air-quality?"+base+"&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,dust,aerosol_optical_depth,european_aqi,us_aqi,uv_index_clear_sky&forecast_days=1",{timeout:12000,retries:0}).catch(e=>{console.warn("Air extra:",e);return null})
      ]);
      if(seq!==wxSeq)return;
      const c=d?.current,day=d?.daily,ac=air?.current;
      if(!c||!Number.isFinite(c.temperature_2m))throw Error("weather fields missing");
      const w={temp:c.temperature_2m,hum:c.relative_humidity_2m,apparent:c.apparent_temperature,wind:c.wind_speed_10m,
        windDirection:c.wind_direction_10m,gust:c.wind_gusts_10m,cloud:c.cloud_cover,precip:c.precipitation,code:c.weather_code,
        pressure:c.surface_pressure,dewPoint:c.dew_point_2m,visibility:c.visibility,
        tempMin:day?.temperature_2m_min?.[0],tempMax:day?.temperature_2m_max?.[0],
        rainProbability:day?.precipitation_probability_max?.[0],sunrise:day?.sunrise?.[0],sunset:day?.sunset?.[0],
        aqi:ac?.us_aqi,pm25:ac?.pm2_5,uv:ac?.uv_index??nearestHourlyValue(air?.hourly,"uv_index",c.time)??day?.uv_index_max?.[0],
        elevation:d.elevation,timezone:d.timezone||"Asia/Kathmandu",time:c.time,fetched:Date.now(),lat,lon};
      try{w.extra=buildWeatherExtra(dx,ax,c?.time)}catch(e){console.warn("Weather extra parse:",e)}
      w.suggestion=smartWeatherAdvice(w);
      if(Number.isFinite(w.elevation)){loc.elevation=w.elevation;if(loc.mode==="gps")lsSet(LS_LOC,{mode:"gps",lat:loc.lat,lon:loc.lon,name:loc.name,altitude:loc.altitude,accuracy:loc.accuracy,speed:loc.speed,elevation:loc.elevation,updatedAt:Date.now()});}
      lsSet(LS_WX,w);showWeather(w,false);renderLocation();
      setServiceState("weatherServiceStatus",Number.isFinite(w.aqi)?"मौसम र वायु गुणस्तर अद्यावधिक":"मौसम अद्यावधिक · वायु गुणस्तर उपलब्ध भएन","success");
      const history=state.locationHistory.find(x=>x.id===loc.historyId);if(history){
        history.weather={temp:w.temp,apparent:w.apparent,humidity:w.hum,windKmh:w.wind,condition:WX_TEXT[w.code]||"मौसम विवरण",updatedAt:w.fetched};
        history.context={...(history.context||{}),...getContextSnapshot(),weatherTemp:nepaliNumber(Math.round(w.temp))+"°C",
          apparentTemperature:w.apparent,weatherCondition:WX_TEXT[w.code]||"मौसम विवरण",humidity:w.hum,windKmh:w.wind,
          windDirection:w.windDirection,windGustKmh:w.gust,pressureHpa:w.pressure,dewPointC:w.dewPoint,visibilityM:w.visibility,
          tempMin:w.tempMin,tempMax:w.tempMax,rainProbability:w.rainProbability,usAqi:w.aqi,pm25:w.pm25,uvIndex:w.uv,
          elevationM:w.elevation,timezone:w.timezone,sunrise:w.sunrise,sunset:w.sunset,weatherUpdated:"अद्यावधिक "+(w.time?nepaliNumber(w.time.slice(11,16)):format24Clock(w.fetched))};
        persist();renderLocationHistory();
      }
    }catch(e){
      if(seq!==wxSeq)return;
      console.warn("Weather:",e);
      const old=lsGet(LS_WX);
      if(old&&Math.abs(old.lat-lat)<.05&&Math.abs(old.lon-lon)<.05&&Date.now()-old.fetched<6*3600e3){
        showWeather(old,true);setServiceState("weatherServiceStatus","पुरानो मौसम · "+(e.message||"सेवा असफल"),"warning");
      }else{
        setText("weatherTemp","--°");setText("weatherCondition",navigator.onLine===false?"इन्टरनेट छैन — मौसम उपलब्ध छैन":"मौसम सेवा अहिले उपलब्ध छैन");
        setText("weatherExtra","");setText("weatherUpdated","");
        setServiceState("weatherServiceStatus","मौसम सेवा असफल · "+(e.message||"नेटवर्क समस्या"),"error");
      }
    }
    updateCurrentContextFromUI();
    const active=state.locationHistory.find(x=>x.id===loc.historyId);
    if(active&&active.source==="gps"&&active.status==="updated"){
      active.context={...(active.context||{}),...getContextSnapshot(active.timestamp),place:loc.name};active.weather=active.weather||null;persist();renderLocationHistory();
    }
  }
  async function reverseName(lat,lon,seq){
    setServiceState("placeServiceStatus","ठेगाना खोज्दै…","loading");
    try{
      const g=await fetchJson(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ne,en`,{timeout:9000,retries:1});
      const admin=Array.isArray(g.localityInfo?.administrative)?g.localityInfo.administrative:[];
      const ward=admin.find(x=>/ward|वडा/i.test((x.description||"")+" "+(x.name||"")));
      const locality=g.locality||g.localityInfo?.informative?.find(x=>/neighbourhood|suburb|hamlet|village/i.test((x.description||"")+" "+(x.name||"")) )?.name;
      const cityRaw=g.city||g.locality||g.localityInfo?.administrative?.find(x=>/municipality|city|district/i.test((x.description||"")+" "+(x.name||"")) )?.name;
      const cityMap={"Kathmandu":"काठमाडौँ","Lalitpur":"ललितपुर","Bhaktapur":"भक्तपुर","Pokhara":"पोखरा","Biratnagar":"विराटनगर","Dhangadhi":"धनगढी"};
      const city=cityMap[cityRaw]||cityRaw;
      const provinceRaw=g.principalSubdivision||"";
      const provinceMap={"Koshi Province":"कोशी","Koshi":"कोशी","Madhesh Province":"मधेश","Madhesh":"मधेश","Bagmati Province":"बागमती","Bagmati":"बागमती","Gandaki Province":"गण्डकी","Gandaki":"गण्डकी","Lumbini Province":"लुम्बिनी","Lumbini":"लुम्बिनी","Karnali Province":"कर्णाली","Karnali":"कर्णाली","Sudurpashchim Province":"सुदूरपश्चिम","Sudurpashchim":"सुदूरपश्चिम","Sudurpaschim Province":"सुदूरपश्चिम","Sudurpaschim":"सुदूरपश्चिम"};
      const province=provinceMap[provinceRaw]||provinceRaw.replace(/ Province$/,"");
      const parts=[ward?.name,locality,city,province].filter((x,i,a)=>x&&a.indexOf(x)===i);
      const name=parts.join(", ")||g.locality||g.city||"GPS स्थान";
      try{const district=admin.find(x=>/district|जिल्ला/i.test((x.description||"")+" "+(x.name||"")));const muni=admin.find(x=>/municipal|गाउँपालिका|नगरपालिका|rural/i.test((x.description||"")+" "+(x.name||"")));
        lsSet("kabijwe.location.address",{lat,lon,ward:ward?.name||"",locality:locality||"",municipality:muni?.name||g.city||"",district:district?.name||"",province:province||"",country:g.countryName||"",countryCode:g.countryCode||"",postcode:g.postcode||"",continent:g.continent||"",admin:admin.slice(0,8).map(x=>({name:x.name,level:x.adminLevel,desc:x.description})).filter(x=>x.name)})}catch{}
      if(seq===locSeq&&name){
        loc.name=name;lsSet(LS_LOC,{mode:"gps",lat:loc.lat,lon:loc.lon,name:loc.name,altitude:loc.altitude,accuracy:loc.accuracy,speed:loc.speed,elevation:loc.elevation,updatedAt:Date.now()});
        const h=state.locationHistory.find(x=>x.id===loc.historyId);if(h){h.place=name;h.context={...(h.context||{}),place:name,locationMode:"GPS बाट"};persist();renderLocationHistory();}
        renderLocation();refreshPanchang();setServiceState("placeServiceStatus",ward?"ठेगाना र वडा पहिचान सफल":"स्थान र प्रदेश पहिचान सफल · वडा उपलब्ध नभएमा","success");updateCurrentContextFromUI();
      }else if(seq===locSeq)setServiceState("placeServiceStatus","निर्देशाङ्क प्राप्त भयो · ठेगाना उपलब्ध भएन","warning");
    }catch(e){if(seq===locSeq)setServiceState("placeServiceStatus","ठेगाना सेवा असफल · "+(e.message||"नेटवर्क समस्या"),"error");}
  }

  /* ---------- Applying a location ---------- */
  let locSeq=0;
  const WIND_DIR=["उत्तर","उत्तर-पूर्व","पूर्व","दक्षिण-पूर्व","दक्षिण","दक्षिण-पश्चिम","पश्चिम","उत्तर-पश्चिम"];
  function windWord(k){return k<2?"शान्त":k<6?"हल्का":k<12?"मन्द":k<20?"मध्यम":k<29?"चल्तापुर्जा":k<39?"बलियो":k<50?"तेज":"हुरी"}
  function walkWord(k){return k<0.5?"स्थिर":k<6?"हिँड्दै":k<12?"छिटो हिँड्दै / दौडँदै":k<25?"साइकल / बिस्तारै गाडी":"गाडीमा"}
  function renderMotion(){
    const el=$("#locationMotion");if(!el)return;
    const n1=v=>nepaliNumber(Number(v).toFixed(1)).replace(/\.०$/,"");
    const parts=[];
    if(Number.isFinite(loc.speed)){const k=loc.speed*3.6;parts.push("मेरो गति "+n1(k)+" km/h ("+walkWord(k)+")")}
    const w=lsGet(LS_WX);
    if(w&&Number.isFinite(w.wind)&&(!w.fetched||Date.now()-w.fetched<6*3600e3)){
      const dir=Number.isFinite(w.windDirection)?WIND_DIR[Math.round(w.windDirection/45)%8]+"बाट":"";
      const gust=Number.isFinite(w.gust)&&w.gust>w.wind+3?"झोक्का "+n1(w.gust):"";
      parts.push("हावाको गति "+n1(w.wind)+" km/h ("+[windWord(w.wind),dir,gust].filter(Boolean).join(", ")+")")}
    el.textContent=parts.join(" · ");el.hidden=!parts.length;
  }
  function renderLocation(){
    setText("placeName",loc.name||"स्थान उपलब्ध छैन");
    setText("locationMode",modeLabel());
    const altitude=Number.isFinite(loc.elevation)?loc.elevation:loc.altitude;
    const alt=$("#locationAltitude");if(alt){alt.textContent=Number.isFinite(loc.elevation)?"▲ उचाइ: "+nepaliNumber(Math.round(loc.elevation))+" मिटर":Number.isFinite(loc.altitude)?"▲ GPS उचाइ: "+nepaliNumber(Math.round(loc.altitude))+" मिटर":"▲ उचाइ: उपलब्ध छैन";alt.classList.toggle("altitude-known",Number.isFinite(altitude));}
    const coords=Number.isFinite(loc.lat)&&Number.isFinite(loc.lon)?"निर्देशाङ्क "+nepaliNumber(loc.lat.toFixed(6))+", "+nepaliNumber(loc.lon.toFixed(6)):"निर्देशाङ्क: उपलब्ध छैन";
    const accuracy=Number.isFinite(loc.accuracy)?"सटीकता ±"+nepaliNumber(Math.round(loc.accuracy))+" मिटर":"";
    setText("locationCoordinates",coords);
    setText("locationAccuracy",[accuracy,"समय क्षेत्र Asia/Kathmandu"].filter(Boolean).join(" · "));
    renderMotion();
    const badge=$("#locationMode");if(badge)badge.dataset.mode=loc.mode;
  }
  function recordLocationAttempt(){
    if(!Array.isArray(state.locationHistory))state.locationHistory=[];
    const stamp=Date.now(),record={id:uid(),timestamp:stamp,timestampISO:new Date(stamp).toISOString(),source:"gps",
      status:"pending",place:"GPS स्थान अनुरोध",latitude:null,longitude:null,altitudeM:null,accuracyM:null,weather:null,context:getContextSnapshot(stamp)};
    state.locationHistory.push(record);persist();return record.id;
  }
  function finishLocationAttempt(id,patch){
    const record=state.locationHistory.find(x=>x.id===id);if(!record)return;
    Object.assign(record,patch);
    if(patch.status==="updated"){
      const capturedAt=Date.now();
      record.timestamp=capturedAt;record.timestampISO=new Date(capturedAt).toISOString();
      record.context=getContextSnapshot(capturedAt);
    }
    persist();try{renderLocationHistory();}catch(error){console.warn("Location history render:",error);}
  }
  function recordLocationUpdate(){
    if(!Array.isArray(state.locationHistory))state.locationHistory=[];
    const stamp=Date.now(),record={id:uid(),timestamp:stamp,timestampISO:new Date(stamp).toISOString(),source:loc.mode,
      status:"updated",place:loc.name,latitude:loc.lat,longitude:loc.lon,altitudeM:Number.isFinite(loc.altitude)?loc.altitude:null,
      accuracyM:Number.isFinite(loc.accuracy)?loc.accuracy:null,weather:null,context:getContextSnapshot(stamp)};
    state.locationHistory.push(record);loc.historyId=record.id;persist();renderLocationHistory();
  }
  function applyLocation(next,{persist=false,historyId=null}={}){
    loc=next;locSeq++;
    if(loc.mode==="gps")lsSet(LS_LOC,{mode:"gps",lat:loc.lat,lon:loc.lon,name:loc.name,altitude:loc.altitude,accuracy:loc.accuracy,speed:loc.speed,elevation:loc.elevation,updatedAt:Date.now()});else if(persist&&loc.mode==="manual")lsSet(LS_LOC,{mode:"manual",id:loc.id});
    if(loc.mode==="gps"&&historyId){finishLocationAttempt(historyId,{status:"updated",place:loc.name,latitude:loc.lat,longitude:loc.lon,
      altitudeM:Number.isFinite(loc.altitude)?loc.altitude:null,accuracyM:Number.isFinite(loc.accuracy)?loc.accuracy:null});loc.historyId=historyId;}
    else if(loc.mode==="gps"||loc.mode==="manual")recordLocationUpdate();
    fillManualSelect();renderLocation();refreshPanchang();loadWeather();
    if(loc.mode==="gps")reverseName(loc.lat,loc.lon,locSeq);
  }
  const manualPlace=$("#manualPlace");
  if(manualPlace)manualPlace.addEventListener("change",e=>{
    const hit=LOCATIONS.find(x=>x.id===e.target.value);if(!hit)return;
    applyLocation({mode:"manual",id:hit.id,name:hit.name,lat:hit.lat,lon:hit.lon},{persist:true});
    toast(`स्थान: ${hit.name} (हातले छानिएको)`);
  });
  $("#timeLocationBtn").addEventListener("click",()=>{
    const btn=$("#timeLocationBtn"),label=btn.querySelector(".loc-text");
    const status=(message,state="info")=>setServiceState("gpsServiceStatus",message,state);
    if(btn.disabled)return;
    if(!navigator.geolocation){status("यो browser मा GPS सुविधा उपलब्ध छैन","error");toast("Browser ले स्थान सेवा उपलब्ध गराएन।");return;}
    if(!window.isSecureContext){status("GPS रोकिएको · मोबाइलमा HTTPS चाहिन्छ (HTTP LAN सुरक्षित होइन)","error");toast("मोबाइलमा GPS चलाउन HTTPS आवश्यक छ। http://10.x.x.x बाट GPS चल्दैन; localhost भने अपवाद हो।");return;}
    btn.disabled=true;if(label)label.textContent="क्षण सुरक्षित गर्दै…";
    status("GPS अनुरोध सुरु भयो · फोनको Location खुला राख्नुहोस्","loading");
    let attemptId=null,completed=false;
    try{attemptId=recordLocationAttempt();}catch(err){console.warn("GPS history start:",err);}
    const finishButton=()=>{btn.disabled=false;if(label)label.textContent="फेरि यो क्षण सुरक्षित गर्नुहोस्";};
    const fail=(err)=>{
      if(completed)return;completed=true;finishButton();
      const code=err?.code,denied=code===1,timeout=code===3;
      const unavailable=code===2;
      const message=denied?"स्थान अनुमति अस्वीकृत":timeout?"GPS सङ्केत आउन समय लाग्यो":unavailable?"फोन/Browser ले स्थान पत्ता लगाउन सकेन":"फोनको स्थान उपलब्ध भएन";
      try{if(attemptId)finishLocationAttempt(attemptId,{status:denied?"denied":"failed",note:message,code:code||null});}catch(e){console.warn("GPS history update:",e);}
      status(denied?"अनुमति अस्वीकृत · Browser Site settings मा Location Allow गर्नुहोस्":timeout?"समय सकियो · Location खोल्नुहोस् र खुला ठाउँमा पुनः प्रयास गर्नुहोस्":unavailable?"स्थान उपलब्ध भएन · GPS/Location सेवा र नेटवर्क जाँच्नुहोस्":"GPS उपलब्ध भएन · Location setting जाँच्नुहोस्","error");
      toast(denied?"Browser Site settings र Android App permissions मा Location Allow गर्नुहोस्।":timeout?"GPS सङ्केत कमजोर छ। फोनको Location खोल्नुहोस् र खुला ठाउँमा प्रयास गर्नुहोस्।":unavailable?"फोनको Location/GPS खोल्नुहोस्, इन्टरनेट जडान जाँच्नुहोस् र फेरि प्रयास गर्नुहोस्।":"फोनको Location सेवा जाँचेर फेरि प्रयास गर्नुहोस्।");
    };
    const success=(position)=>{
      if(completed)return;
      const c=position?.coords,lat=c?.latitude,lon=c?.longitude;
      if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180){fail({code:2});return;}
      if(!attemptId){try{attemptId=recordLocationAttempt();}catch(err){console.warn("GPS record creation:",err);}}
      completed=true;finishButton();
      lsSet("kabijwe.location.fix",{lat,lon,altitude:Number.isFinite(c.altitude)?c.altitude:null,altitudeAccuracy:Number.isFinite(c.altitudeAccuracy)?c.altitudeAccuracy:null,heading:Number.isFinite(c.heading)?c.heading:null,speed:Number.isFinite(c.speed)?c.speed:null,accuracy:Number.isFinite(c.accuracy)?c.accuracy:null,time:position.timestamp||Date.now()});
      const next={mode:"gps",id:"",name:"GPS स्थान",lat,lon,altitude:Number.isFinite(c.altitude)?c.altitude:null,accuracy:Number.isFinite(c.accuracy)?c.accuracy:null,speed:Number.isFinite(c.speed)?c.speed:(Number.isFinite(loc.speed)?loc.speed:null)};if(Number.isFinite(next.speed))lsSet(LS_SPEED,next.speed);
      try{applyLocation(next,{historyId:attemptId});}
      catch(err){console.error("GPS location apply:",err);loc=next;renderLocation();try{refreshPanchang();}catch{}try{loadWeather();}catch{}}
      status("GPS सफल · शुद्धता ±"+nepaliNumber(Math.round(c.accuracy||0))+" मिटर","success");
      toast("यो क्षण सुरक्षित भयो। मौसम र पञ्चाङ्ग अद्यावधिक हुँदैछन्।");
    };
    const fallback=(err)=>{
      if(err?.code===1){fail(err);return;}
      status("GPS सङ्केत कमजोर · नेटवर्कको सहायताले स्थान खोजिँदैछ","loading");
      try{navigator.geolocation.getCurrentPosition(success,fail,{enableHighAccuracy:false,timeout:20000,maximumAge:60000});}
      catch(e){fail(e);}
    };
    try{navigator.geolocation.getCurrentPosition(success,fallback,{enableHighAccuracy:true,timeout:18000,maximumAge:0});}
    catch(err){fail(err);}
  });
  window.addEventListener("online",()=>{loadBsDate(true);loadWeather()});

  /* ---------- Main loop ---------- */
  let lastKey="",lastHeavy=0;
  function tick(){
    const now=Date.now(),key=nptKey(now);
    if(key!==lastKey){lastKey=key;bsKey="";loadBsDate();refreshPanchang();lastHeavy=now}   // Nepal midnight rollover
    else if(now-lastHeavy>=60000){lastHeavy=now;refreshPanchang()}
    renderDate();drawSun();renderGhadiPala();
  }
  fillManualSelect();renderLocation();
  lastKey=nptKey(Date.now());lastHeavy=Date.now();
  refreshPanchang();loadBsDate();loadWeather();tick();
  setInterval(tick,1000);
  setInterval(()=>loadWeather(),20*60*1000);
  function previewEntries(){const list=state.entries.filter(e=>!e.tripNote).sort((a,b)=>b.updated-a.updated);$("#recentEntries").innerHTML=list.length?list.map(e=>{const ctx=formatContextLine(e.context);return `<article class="entry-card post-tap-card" data-entry-open="${e.id}" tabindex="0" role="button"><div class="entry-meta"><span>${dateText(e.date)}</span><span>${e.visibility==="private"?"🔒 निजी":e.visibility==="public"?"◉ प्रकाशनका लागि":"ड्राफ्ट"}</span></div>${ctx?`<div class="entry-context">${esc(ctx)}</div>`:""}<h3>${esc(e.title||"शीर्षकविहीन पाना")}</h3><p>${e.openOn&&e.openOn>nptISO()?"🔒 "+esc(npDate(e.openOn))+" मा खुल्ने पत्र":esc(e.content.slice(0,130))}</p><small class="tap-hint">Letterhead · खोल्न ट्याप गर्नुहोस्</small></article>`}).join(""):`<div class="empty-state">तपाईंको पहिलो डायरी यहाँ देखिनेछ।</div>`;$("#recentEntries").querySelectorAll("[data-entry-open]").forEach(card=>{const open=()=>openPostView(state.entries.find(e=>e.id===card.dataset.entryOpen));card.onclick=open;card.onkeydown=ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();open()}}})}

  let pendingEntryMedia=[];

  // ---- Media store: photos, videos and voice live in IndexedDB (large space), posts keep only a reference ----
  const MediaDB=(()=>{let dbp=null;const open=()=>dbp||(dbp=new Promise((res,rej)=>{if(!window.indexedDB)return rej(new Error("IndexedDB उपलब्ध छैन"));const r=indexedDB.open("mero-diary-media",1);r.onupgradeneeded=()=>r.result.createObjectStore("files");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
    const tx=(mode,fn)=>open().then(db=>new Promise((res,rej)=>{const t=db.transaction("files",mode),st=t.objectStore("files"),out=fn(st);t.oncomplete=()=>res(out&&out.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error||new Error("भण्डारण भरिएको हुन सक्छ"))}));
    return {put:(id,blob)=>tx("readwrite",st=>st.put(blob,id)),get:id=>tx("readonly",st=>st.get(id)),del:id=>tx("readwrite",st=>st.delete(id))}})();
  const mediaUrlCache=new Map();
  try{navigator.storage?.persist?.()}catch{}
  function guessMediaType(file){if(file.type)return file.type;const ext=(file.name||"").split(".").pop().toLowerCase();return ({jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",heic:"image/heic",gif:"image/gif",mp4:"video/mp4",m4v:"video/mp4",mov:"video/quicktime","3gp":"video/3gpp",webm:"video/webm",mkv:"video/x-matroska",mp3:"audio/mpeg",m4a:"audio/mp4",aac:"audio/aac",ogg:"audio/ogg",opus:"audio/ogg",wav:"audio/wav",amr:"audio/amr"})[ext]||""}
  async function storeMediaBlob(blob,name,type){const id="m_"+uid();await MediaDB.put(id,blob);mediaUrlCache.set(id,URL.createObjectURL(blob));return {id,name,type,size:blob.size,store:"idb"}}
  function mediaSrcAttr(m){if(m.data)return 'src="'+m.data+'"';const u=m.id&&mediaUrlCache.get(m.id);return u?'src="'+u+'"':'data-media-id="'+esc(m.id||"")+'"'}
  async function hydrateMedia(root){if(!root)return;for(const el of root.querySelectorAll("[data-media-id]")){const id=el.getAttribute("data-media-id");if(!id)continue;try{let u=mediaUrlCache.get(id);if(!u){const blob=await MediaDB.get(id);if(!blob)continue;u=URL.createObjectURL(blob);mediaUrlCache.set(id,u)}el.src=u;el.removeAttribute("data-media-id")}catch{}}}
  function blobToDataUrl(blob){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(blob)})}
  async function dataUrlToBlob(d){return (await fetch(d)).blob()}
  function readMediaFile(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve({name:file.name,type:file.type,data:r.result,size:file.size});r.onerror=()=>reject(new Error("फाइल पढ्न सकिएन"));r.readAsDataURL(file)})}
  function mediaMarkup(media=[]){return media.map((m,i)=>{const a=mediaSrcAttr(m),rm='<button type="button" class="media-remove" data-media-index="'+i+'" aria-label="हटाउनुहोस्">×</button>';const el=m.type?.startsWith("image/")?'<img '+a+' alt="'+esc(m.name||"डायरी तस्बिर")+'">':m.type?.startsWith("audio/")?'<audio controls preload="metadata" '+a+'></audio>':m.type?.startsWith("video/")?'<video controls playsinline preload="metadata" '+a+'></video>':'';return el?'<div class="media-item">'+el+rm+'</div>':''}).join("")}
  function updateMediaPreview(){const el=$("#entryMediaPreview");if(!el)return;el.innerHTML=mediaMarkup(pendingEntryMedia);el.querySelectorAll(".media-remove").forEach(b=>b.onclick=()=>{pendingEntryMedia.splice(Number(b.dataset.mediaIndex),1);updateMediaPreview()});hydrateMedia(el);try{window.MeroMediaEdit&&window.MeroMediaEdit(el)}catch(err){console.warn(err)}}
  let curEditorCtx=null;
  function openEditor(entry=null){if(entry&&entry.locked&&!entry.__plain&&window.MeroLock)return window.MeroLock.edit(entry);$("#entryForm").reset();pendingEntryMedia=(entry?.media||[]).slice();$("#entryId").value=entry?.id||"";$("#entryTitle").value=entry?.title||"";$("#entryDate").value=entry?.date||nptISO();$("#entryMood").value=entry?.mood||"शान्त";$("#entryContent").value=entry?.content||"";$("#entryType").value=entry?.type||"diary";if($("#entryCategory"))$("#entryCategory").value=entry?.category||(entry?.type==="poem"?"poem":"");$("#entryVisibility").value=entry?.visibility||"private";if($("#entrySharedWith"))$("#entrySharedWith").value=JSON.stringify(entry?.sharedWith||[]);$("#privacyHelp").textContent=privacyHelpText($("#entryVisibility").value);$("#entryTags").value=entry?.tags||"";{const N2=v=>nepaliNumber(v);$("#entryEnergy").value=entry?.energy||3;$("#entryStress").value=entry?.stress||2;$("#entryEnergyOut").textContent=N2($("#entryEnergy").value);$("#entryStressOut").textContent=N2($("#entryStress").value);$("#entrySleep").value=entry?.sleep??"";const g=entry?.gratitude||[];["grat1","grat2","grat3"].forEach((id,i)=>$("#"+id).value=g[i]||"");$("#entryOpenOn").value=entry?.openOn||""}$("#editorEyebrow").textContent=entry?"LETTERHEAD · सम्पादन":"LETTERHEAD · नयाँ पोस्ट";$("#editorHeading").textContent=entry?(entry.title||"डायरीको पोस्ट"):"नयाँ पोस्ट";const editorContext=entry?.context||getContextSnapshot();curEditorCtx=editorContext;const stamp=$("#editorContextStamp");if(stamp)stamp.innerHTML=contextStampHTML(editorContext);const detail=$("#entryContextDetailsContent");if(detail)detail.innerHTML=contextDetailsHTML(editorContext);const detailPanel=$("#entryContextDetails");if(detailPanel)detailPanel.open=false;$("#deleteEntry").style.visibility=entry?"visible":"hidden";updateMediaPreview();void 0;$("#editorDialog").showModal()}
  $("#homeDiaryFab").addEventListener("click",()=>{
    openEditor();
    $("#entryTitle").value="आजको डायरी";
    $("#editorEyebrow").textContent="आजको डायरी";
    $("#editorHeading").textContent="आजको डायरी";
  });
  // Diary creation and media capture are handled only by the diary editor opened from the fixed FAB.
  ["entryPhotoCamera","entryPhoto","entryVideoCamera","entryVideo","entryAudio"].forEach(id=>$("#"+id).addEventListener("change",async e=>{const file=e.target.files?.[0];e.target.value="";if(!file)return;const type=guessMediaType(file);if(!/^(image|video|audio)\//.test(type)){toast("यो फाइलको प्रकार चिनिएन। फोटो, भिडियो वा अडियो छान्नुहोस्।");return}
    try{const est=await navigator.storage?.estimate?.();if(est&&est.quota&&est.usage!=null&&est.quota-est.usage<file.size*1.1){toast("फोनमा ठाउँ पुगेन। केही ठूला भिडियो हटाएर पुनः प्रयास गर्नुहोस्।");return}}catch{}
    try{toast(type.startsWith("video/")?"भिडियो थपिँदैछ…":"मिडिया थपिँदैछ…");const item=await storeMediaBlob(file,file.name||"media",type);pendingEntryMedia.push(item);updateMediaPreview();toast(type.startsWith("video/")?"भिडियो थपियो।":"मिडिया थपियो।")}catch(err){toast("मिडिया सुरक्षित गर्न सकिएन: "+(err?.message||"भण्डारण समस्या"))}}));
  let voiceRecorder=null,voiceChunks=[],voiceBlob=null,voiceStream=null,voiceElapsed=0,voiceStartAt=0,voiceTimerHandle=null,voiceAudioContext=null,voiceAnalyser=null,voiceVisualFrame=0;
  function voiceTime(ms){const t=Math.floor(ms/1000);return String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0")}
  function voiceUpdate(label){$("#voiceStatus").textContent=label;$("#voiceTimer").textContent=voiceTime(voiceElapsed);$("#voiceProgress").style.width=Math.min(100,voiceElapsed/600000*100)+"%"}
  function animateVoice(){if(!voiceAnalyser)return;const bins=new Uint8Array(voiceAnalyser.frequencyBinCount);voiceAnalyser.getByteFrequencyData(bins);const bars=$$("#voiceEqualizer i");bars.forEach((bar,i)=>{const v=bins[Math.floor(i*bins.length/Math.max(1,bars.length))]||0;bar.style.height=(4+Math.round(v/255*31))+"px"});voiceVisualFrame=requestAnimationFrame(animateVoice)}
  function startVoiceVisualizer(stream){const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return;try{voiceAudioContext=new AudioCtx();voiceAnalyser=voiceAudioContext.createAnalyser();voiceAnalyser.fftSize=128;voiceAnalyser.smoothingTimeConstant=.78;voiceAudioContext.createMediaStreamSource(stream).connect(voiceAnalyser);voiceAudioContext.resume?.();animateVoice()}catch{voiceAnalyser=null}}
  function stopVoiceVisualizer(){cancelAnimationFrame(voiceVisualFrame);voiceVisualFrame=0;voiceAnalyser=null;$$(".voice-equalizer i").forEach(bar=>bar.style.height="4px");if(voiceAudioContext){voiceAudioContext.close().catch(()=>{});voiceAudioContext=null}}
  $("#voiceStart").onclick=()=>{if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast("यो ब्राउजरमा आवाज रेकर्ड सुविधा उपलब्ध छैन।");return}if(!confirm("माइक्रोफोनबाट रेकर्ड गर्न अनुमति दिनुहुन्छ? अरू व्यक्तिको आवाज रेकर्ड गर्नुअघि उहाँको स्पष्ट अनुमति लिनुहोस्।"))return;navigator.mediaDevices.getUserMedia({audio:true}).then(stream=>{voiceStream=stream;voiceChunks=[];voiceBlob=null;voiceElapsed=0;voiceStartAt=Date.now();startVoiceVisualizer(stream);voiceRecorder=new MediaRecorder(stream);voiceRecorder.ondataavailable=ev=>{if(ev.data?.size)voiceChunks.push(ev.data)};voiceRecorder.onstop=()=>{voiceBlob=new Blob(voiceChunks,{type:voiceRecorder.mimeType||"audio/webm"});voiceStream?.getTracks().forEach(t=>t.stop());voiceStream=null;stopVoiceVisualizer();clearInterval(voiceTimerHandle);$("#voiceStart").disabled=false;$("#voicePause").disabled=true;$("#voiceStop").disabled=true;$("#voicePause").textContent="पज";$("#voiceSave").disabled=!voiceBlob.size;voiceUpdate(voiceBlob.size?"रोकियो · पोस्टमा जोड्न तयार":"आवाज रेकर्ड भएन")};voiceRecorder.start(400);$("#voiceStart").disabled=true;$("#voicePause").disabled=false;$("#voiceStop").disabled=false;$("#voiceSave").disabled=true;voiceTimerHandle=setInterval(()=>{if(voiceRecorder?.state==="recording"){voiceElapsed+=Date.now()-voiceStartAt;voiceStartAt=Date.now();voiceUpdate("रेकर्ड हुँदैछ")}if(voiceElapsed>=600000&&voiceRecorder?.state==="recording")voiceRecorder.stop()},250);voiceUpdate("रेकर्ड हुँदैछ")}).catch(err=>{toast(err.name==="NotAllowedError"?"माइक्रोफोन अनुमति दिइएन।":"माइक्रोफोन सुरु हुन सकेन।");$("#voiceStatus").textContent="रेकर्ड सुरु भएन"})};
  $("#voicePause").onclick=()=>{if(!voiceRecorder)return;if(voiceRecorder.state==="recording"){voiceElapsed+=Date.now()-voiceStartAt;voiceRecorder.pause();cancelAnimationFrame(voiceVisualFrame);clearInterval(voiceTimerHandle);$("#voicePause").textContent="फेरि सुरु";voiceUpdate("पज गरिएको")}else if(voiceRecorder.state==="paused"){voiceRecorder.resume();voiceAudioContext?.resume?.();animateVoice();voiceStartAt=Date.now();$("#voicePause").textContent="पज";voiceTimerHandle=setInterval(()=>{if(voiceRecorder?.state==="recording"){voiceElapsed+=Date.now()-voiceStartAt;voiceStartAt=Date.now();voiceUpdate("रेकर्ड हुँदैछ")}},250)}};
  $("#voiceStop").onclick=()=>{if(voiceRecorder&&voiceRecorder.state!=="inactive"){if(voiceRecorder.state==="recording")voiceElapsed+=Date.now()-voiceStartAt;voiceRecorder.stop()}};
  $("#voiceSave").onclick=async()=>{if(!voiceBlob)return;try{const item=await storeMediaBlob(voiceBlob,"voice-"+Date.now()+".webm",voiceBlob.type||"audio/webm");pendingEntryMedia.push(item);updateMediaPreview();voiceBlob=null;$("#voiceSave").disabled=true;voiceUpdate("आवाज पोस्टमा जोडियो");toast("आवाज पोस्टमा जोडियो।")}catch(err){toast("आवाज सुरक्षित गर्न सकिएन।")}};
  $("#entryForm").addEventListener("submit",async e=>{e.preventDefault();if(e.submitter&&e.submitter.value==="cancel"){$("#editorDialog").close();return}try{await saveEntryFromForm()}catch(err){console.error("Mero diary save failed:",err);toast("पोस्ट सुरक्षित हुन सकेन: "+(err&&err.message||err))}});
  async function saveEntryFromForm(){const id=$("#entryId").value;const old=state.entries.find(x=>x.id===id);let ctx;try{ctx=getContextSnapshot()}catch(err){console.warn("context snapshot failed",err);ctx={capturedAt:Date.now(),capturedAtISO:new Date().toISOString()}}const title=$("#entryTitle").value.trim();const content=$("#entryContent").value.trim();if(!title&&!content&&!pendingEntryMedia.length){toast("शीर्षक, शब्द वा मिडिया मध्ये केही थप्नुहोस्।");return}const item={id:id||uid(),title:title||"मिडिया पोस्ट",date:$("#entryDate").value||nptISO(),mood:$("#entryMood").value,content,type:$("#entryType").value,visibility:$("#entryVisibility").value,tags:$("#entryTags").value,energy:+$("#entryEnergy").value||null,stress:+$("#entryStress").value||null,sleep:$("#entrySleep").value===""?null:+$("#entrySleep").value,gratitude:["grat1","grat2","grat3"].map(id=>$("#"+id).value.trim()).filter(Boolean),category:($("#entryCategory")?.value)||(window.MeroWriting?window.MeroWriting.guess($("#entryTitle").value,$("#entryContent").value,$("#entryType").value):""),openOn:$("#entryOpenOn").value||"",sharedWith:(()=>{try{return JSON.parse($("#entrySharedWith").value||"[]")}catch{return[]}})(),media:pendingEntryMedia,created:old?.created||Date.now(),updated:Date.now(),context:old?.context||ctx};const backup=old?Object.assign({},old):null;let saved=false;try{if(old)Object.assign(old,item);else state.entries.push(item);saved=persistQuiet()}catch(err){saved=false}if(!saved){saved=await freeLocalSpace()&&persistQuiet()}if(!saved){if(old)Object.assign(old,backup);else state.entries=state.entries.filter(x=>x!==item);toast("पोस्ट सुरक्षित हुन सकेन — फोनको भण्डारण भरिएको छ। मिडिया हटाएर वा सानो फाइल छानेर पुनः प्रयास गर्नुहोस्।");return}$("#editorDialog").close();try{renderAll()}catch(err){console.error("render after save failed",err)}try{window.dispatchEvent(new CustomEvent("mero:entry-saved",{detail:item}))}catch{}toast("पोस्ट सुरक्षित भयो · सिर्जना → मेरो डायरीका पानाहरू।")}
  $("#deleteEntry").onclick=()=>{const id=$("#entryId").value;if(id&&confirm("यो पाना मेटाउने?")){(state.entries.find(e=>e.id===id)?.media||[]).forEach(m=>{if(m.store==="idb"&&m.id)MediaDB.del(m.id).catch(()=>{})});state.entries=state.entries.filter(e=>e.id!==id);persist();try{window.dispatchEvent(new CustomEvent("mero:entry-deleted",{detail:id}))}catch{}$("#editorDialog").close();renderAll();toast("पाना मेटाइयो।")}};
  let activeBookEntries=[],activeBookIndex=0,bookTouchX=0;
  function bookMetaLine(ctx){if(!ctx)return "";const a=[];if(ctx.nepalTime)a.push("◷ "+ctx.nepalTime);if(ctx.adDate)a.push("▦ "+ctx.adDate);if(ctx.bsDate)a.push("वि.सं. "+ctx.bsDate);if(ctx.weekday)a.push(ctx.weekday);if(ctx.tithi)a.push("☾ "+ctx.tithi+(ctx.paksha?" "+ctx.paksha:""));if(ctx.nakshatra)a.push("✧ "+ctx.nakshatra+(ctx.nakshatraPada?" "+ctx.nakshatraPada:""));if(ctx.yoga)a.push("✺ "+ctx.yoga);if(ctx.karana)a.push("करण "+ctx.karana);if(ctx.moonRashi)a.push("चन्द्र "+ctx.moonRashi);if(ctx.sunRashi)a.push("सूर्य "+ctx.sunRashi);if(ctx.lunarMonth)a.push(ctx.lunarMonth);if(ctx.ayana)a.push(ctx.ayana);if(ctx.ghadiPala)a.push("घडी "+ctx.ghadiPala);if(ctx.sunrise||ctx.sunset)a.push("☀ "+[ctx.sunrise,ctx.sunset].filter(Boolean).join("/"));if(ctx.season)a.push(ctx.season);if(ctx.place)a.push("⌖ "+ctx.place);if(ctx.latitude!=null&&ctx.longitude!=null)a.push(Number(ctx.latitude).toFixed(4)+","+Number(ctx.longitude).toFixed(4));if(ctx.altitudeM!=null)a.push("उचाइ "+Math.round(ctx.altitudeM)+"m");if(ctx.accuracyM!=null)a.push("±"+Math.round(ctx.accuracyM)+"m");if(ctx.weatherTemp||ctx.weatherCondition)a.push("☼ "+[ctx.weatherTemp,ctx.weatherCondition].filter(Boolean).join(" "));if(ctx.humidity!=null)a.push("आर्द्रता "+ctx.humidity+"%");if(ctx.windKmh!=null)a.push("हावा "+ctx.windKmh+"km/h");return a.join(" · ")}

  function bookSimpleTop(ctx){const p=simpleContextParts(ctx).filter(x=>["date","tithi","nakshatra"].includes(x.k));return p.length?'<div class="book-top-meta book-simple-meta"><div>'+p.map(x=>esc(x.t)).join(' <span class="book-inline-dot">•</span> ')+'</div></div>':""}
  function bookSimpleFooter(ctx){const p=simpleContextParts(ctx).filter(x=>["place","weather"].includes(x.k));return p.length?'<div class="book-footer-rule"></div><div class="book-dark-footer"><div class="book-footer-row book-place-weather">'+p.map(x=>esc(x.t)).join(' <span class="book-inline-dot">•</span> ')+'</div></div>':""}

  // ---- दिनपत्र: full details of the day a page was written (opened from the small red dot) ----
  const NAK_LIST=["अश्विनी","भरणी","कृत्तिका","रोहिणी","मृगशिरा","आर्द्रा","पुनर्वसु","पुष्य","आश्लेषा","मघा","पूर्वफाल्गुनी","उत्तरफाल्गुनी","हस्त","चित्रा","स्वाती","विशाखा","अनुराधा","ज्येष्ठा","मूल","पूर्वाषाढा","उत्तराषाढा","श्रवण","धनिष्ठा","शतभिषा","पूर्वभाद्रपदा","उत्तरभाद्रपदा","रेवती"];
  const DIR8=["उत्तर","उत्तर-पूर्व","पूर्व","दक्षिण-पूर्व","दक्षिण","दक्षिण-पश्चिम","पश्चिम","उत्तर-पश्चिम"];
  function daySheetHTML(ctx){ctx=ctx||{};const N=v=>nepaliNumber(v),has=v=>v!=null&&v!==""&&v!=="—"&&!/लोड हुँदै|पर्खँदै/.test(String(v));
    const ms=Number(ctx.capturedAt)||Date.parse(ctx.capturedAtISO||"")||null;
    const lat=Number.isFinite(ctx.latitude)?ctx.latitude:27.7172,lon=Number.isFinite(ctx.longitude)?ctx.longitude:85.3240;
    let live=null;try{if(ms&&PX?.panchang)live=PX.panchang(ms)}catch{}
    const row=(k,v)=>has(v)?'<div class="ds-row"><dt>'+esc(k)+'</dt><dd>'+esc(String(v))+'</dd></div>':"";
    const sub=t=>'<div class="ds-sub">'+esc(t)+'</div>';
    let secN=0;const sec=(title,rows,extra="")=>{const r=rows.join("");secN++;return r||extra?'<section class="ds-sec" id="ds-sec-'+secN+'" data-title="'+esc(title)+'"><h3>'+esc(title)+'</h3>'+(r?'<dl>'+r+'</dl>':"")+extra+'</section>':""};
    const parts=t=>{const o={};new Intl.DateTimeFormat("en-GB",{year:"numeric",month:"2-digit",day:"2-digit",hour:"numeric",minute:"2-digit",weekday:"short",hourCycle:"h23",timeZone:"Asia/Kathmandu"}).formatToParts(t).forEach(q=>o[q.type]=q.value);return {y:+o.year,m:+o.month,d:+o.day,h:+o.hour,mi:+o.minute}};
    const clk=m=>m==null?"":periodWord(Math.floor(m/60)%24)+" "+N(Math.floor(m/60)%12||12)+":"+N(String(Math.round(m%60)%60).padStart(2,"0"));
    const minOf=t=>{const p=parts(t);return p.h*60+p.mi};
    const AD=["जनवरी","फेब्रुअरी","मार्च","अप्रिल","मे","जुन","जुलाई","अगस्ट","सेप्टेम्बर","अक्टोबर","नोभेम्बर","डिसेम्बर"],WD=["आइतबार","सोमबार","मङ्गलबार","बुधबार","बिहीबार","शुक्रबार","शनिबार"];
    const when=t=>{if(!Number.isFinite(t))return "";const p=parts(t),wd=new Date(Date.UTC(p.y,p.m-1,p.d)).getUTCDay();return N(p.d)+" "+AD[p.m-1]+" "+N(p.y)+", "+WD[wd]+" "+clk(p.h*60+p.mi)};
    const dur=m=>N(Math.floor(m/60))+" घण्टा "+N(Math.round(m%60))+" मिनेट";
    const endFmt=x=>{if(!ms||!Number.isFinite(x))return "";const a=parts(ms),b=parts(x);const dd=Math.round((Date.UTC(b.y,b.m-1,b.d)-Date.UTC(a.y,a.m-1,a.d))/864e5);return (["आज","भोलि","पर्सि"][dd]||"")+" "+clk(b.h*60+b.mi)};
    const endOf=(saved,obj)=>has(stripEnd(saved))?stripEnd(saved):endFmt(obj?.endMs);
    // reference tables
    const RASHI_LORD={"मेष":"मङ्गल","वृष":"शुक्र","मिथुन":"बुध","कर्कट":"चन्द्र","सिंह":"सूर्य","कन्या":"बुध","तुला":"शुक्र","वृश्चिक":"मङ्गल","धनु":"बृहस्पति","मकर":"शनि","कुम्भ":"शनि","मीन":"बृहस्पति"};
    const NAK_LORD=["केतु","शुक्र","सूर्य","चन्द्र","मङ्गल","राहु","बृहस्पति","शनि","बुध"];
    const NAK_DEITY=["अश्विनीकुमार","यम","अग्नि","ब्रह्मा","सोम (चन्द्र)","रुद्र","अदिति","बृहस्पति","सर्प","पितृ","भग","अर्यमा","सविता","विश्वकर्मा","वायु","इन्द्राग्नि","मित्र","इन्द्र","निरृति","अप् (जल)","विश्वेदेव","विष्णु","अष्टवसु","वरुण","अजैकपाद","अहिर्बुध्न्य","पूषा"];
    const NAK_GANA=["देव","मनुष्य","राक्षस","मनुष्य","देव","मनुष्य","देव","देव","राक्षस","राक्षस","मनुष्य","मनुष्य","देव","राक्षस","देव","राक्षस","देव","राक्षस","राक्षस","मनुष्य","मनुष्य","देव","राक्षस","राक्षस","मनुष्य","मनुष्य","देव"];
    const VAAR_LORD=["सूर्य","चन्द्र","मङ्गल","बुध","बृहस्पति","शुक्र","शनि"];
    const NAK_YONI=["घोडा","हात्ती","भेडा","सर्प","सर्प","कुकुर","बिरालो","भेडा","बिरालो","मुसा","मुसा","गाई","भैँसी","बाघ","भैँसी","बाघ","मृग","मृग","कुकुर","बाँदर","न्याउरी","बाँदर","सिंह","घोडा","सिंह","गाई","हात्ती"];
    const NADI=["आदि","मध्य","अन्त्य","अन्त्य","मध्य","आदि"];
    const TITHI_DEITY=["अग्नि","ब्रह्मा","गौरी","गणेश","नाग","कार्तिकेय","सूर्य","शिव","दुर्गा","यम","विश्वेदेव","विष्णु","कामदेव","शिव","चन्द्र"];
    const TITHI_TYPE=["नन्दा","भद्रा","जया","रिक्ता","पूर्णा"];
    const YOGA_BAD=["विष्कम्भ","अतिगण्ड","शूल","गण्ड","व्याघात","वज्र","व्यतीपात","परिघ","वैधृति"];
    const STHIRA_KARANA=["शकुनि","चतुष्पद","नाग","किंस्तुघ्न"];
    const TATTVA={"मेष":"अग्नि","सिंह":"अग्नि","धनु":"अग्नि","वृष":"पृथ्वी","कन्या":"पृथ्वी","मकर":"पृथ्वी","मिथुन":"वायु","तुला":"वायु","कुम्भ":"वायु","कर्कट":"जल","वृश्चिक":"जल","मीन":"जल"};
    const RNATURE={"मेष":"चर","कर्कट":"चर","तुला":"चर","मकर":"चर","वृष":"स्थिर","सिंह":"स्थिर","वृश्चिक":"स्थिर","कुम्भ":"स्थिर","मिथुन":"द्विस्वभाव","कन्या":"द्विस्वभाव","धनु":"द्विस्वभाव","मीन":"द्विस्वभाव"};
    const DISHA_SHOOL=["पश्चिम","पूर्व","उत्तर","उत्तर","दक्षिण","पश्चिम","पूर्व"];
    const nakIdx=l=>Math.floor(((l%360)+360)%360/(360/27))%27,padaOf=l=>Math.floor((((l%360)+360)%360%(360/27))/(360/108))+1;
    // 1. date and time, eras
    const P1=ms?parts(ms):null,season=String(ctx.season||"").replace(/^ऋतु\s*[·:：]?\s*/,"");
    const t1=[row("नेपाल समय",ctx.nepalTime),row("विक्रम संवत्",ctx.bsDate),row("ग्रेगोरियन मिति",ctx.adDate),row("बार",ctx.weekday),row("हप्ता",has(ctx.weekNumber)?String(ctx.weekNumber).replace(/^हप्ता\s*/,""):""),row("ऋतु",season),row("ऋतुको स्वभाव",ctx.seasonDescription)];
    if(P1){const doy=Math.round((Date.UTC(P1.y,P1.m-1,P1.d)-Date.UTC(P1.y,0,1))/864e5)+1,leap=(P1.y%4===0&&P1.y%100!==0)||P1.y%400===0;t1.push(row("वर्षको दिन",N(doy)+" औँ दिन · बाँकी "+N((leap?366:365)-doy)+" दिन"));
      const shaka=(P1.m>3||(P1.m===3&&P1.d>=22))?P1.y-78:P1.y-79;
      let ns="";try{const order=["चैत्र","वैशाख","ज्येष्ठ","आषाढ","श्रावण","भाद्रपद","आश्विन","कार्तिक","मार्गशीर्ष","पौष","माघ","फाल्गुन"],am=PX?.lunarMonth?PX.lunarMonth(ms).amanta:"",k=order.indexOf(am);if(k>=0)ns=N(k>=7&&P1.m>=9?P1.y-879:P1.y-880)}catch{}
      t1.push(row("नेपाल संवत्",ns),row("शक संवत्",N(shaka)),row("कलि संवत्",N(shaka+3179)),row("जुलियन दिन",N((ms/864e5+2440587.5).toFixed(3))));
      try{if(PX?.longitudes){const sunAt=t=>PX.longitudes(t).sun;let prev=sunAt(ms),hit=null;for(let k=1;k<=370;k++){const t=ms+k*864e5,v=sunAt(t);if(v<prev){hit=t;break}prev=v}if(hit){const days=Math.ceil((hit-ms)/864e5);t1.push(row("नयाँ वर्ष (वैशाख १) सम्म",N(days)+" दिन"))}}}catch{}}
    // 2. panchang
    const tithi=has(ctx.tithi)?ctx.tithi:live?.tithi?.name,paksha=has(ctx.paksha)?ctx.paksha:live?.tithi?.paksha,nak=has(ctx.nakshatra)?ctx.nakshatra:live?.nakshatra?.name;
    const moonR=has(ctx.moonRashi)?ctx.moonRashi:live?.moonRashi?.name,sunR=has(ctx.sunRashi)?ctx.sunRashi:live?.sunRashi?.name;
    const ni=live&&Number.isFinite(live.moonLongitudeSidereal)?nakIdx(live.moonLongitudeSidereal):NAK_LIST.indexOf(nak);
    let moon="",moonAge="";try{if(ms&&PX?.elongation){const el=PX.elongation(ms),ill=Math.round((1-Math.cos(el*Math.PI/180))/2*100);moon=N(ill)+"% उज्यालो · "+(el<180?"शुक्ल (बढ्दो)":"कृष्ण (घट्दो)");moonAge=N((el/(360/29.530589)).toFixed(1))+" दिन"}}catch{}
    const t2=[row("तिथि",tithi?(tithi+(live?.tithi?.number?" · "+(paksha&&/कृष्ण/.test(paksha)?"कृष्ण":"शुक्ल")+" पक्षको "+N(((live.tithi.number-1)%15)+1)+" औँ":"")):""),row("पक्ष",paksha),row("तिथि समाप्ति",endOf(ctx.tithiEnd,live?.tithi)),
      row("नक्षत्र",[nak,ctx.nakshatraPada||(live&&Number.isFinite(live.moonLongitudeSidereal)?"पाद "+N(padaOf(live.moonLongitudeSidereal)):"")].filter(has).join(" · ")),row("नक्षत्र समाप्ति",endOf(ctx.nakshatraEnd,live?.nakshatra)),
      row("नक्षत्र स्वामी · देवता",ni>=0?NAK_LORD[ni%9]+" · "+NAK_DEITY[ni]:""),row("नक्षत्र गण",ni>=0?NAK_GANA[ni]+" गण":""),
      row("योग",[has(ctx.yoga)?ctx.yoga:live?.yoga?.name,endOf(ctx.yogaEnd,live?.yoga)].filter(has).join(" · समाप्ति ")),row("करण",[has(ctx.karana)?ctx.karana:live?.karana?.name,endOf(ctx.karanaEnd,live?.karana)].filter(has).join(" · समाप्ति ")),
      row("चन्द्र राशि",moonR?moonR+(RASHI_LORD[moonR]?" (स्वामी "+RASHI_LORD[moonR]+")":""):""),row("सूर्य राशि",sunR?sunR+(RASHI_LORD[sunR]?" (स्वामी "+RASHI_LORD[sunR]+")":""):""),
      row("सूर्य नक्षत्र",live&&Number.isFinite(live.sunLongitudeSidereal)?NAK_LIST[nakIdx(live.sunLongitudeSidereal)]+" · पाद "+N(padaOf(live.sunLongitudeSidereal)):""),
      row("बारको स्वामी",WD.indexOf(ctx.weekday)>=0?VAAR_LORD[WD.indexOf(ctx.weekday)]:""),row("चन्द्रमास",ctx.lunarMonth),row("अयन",ctx.ayana),row("चन्द्रकला",moon),row("चन्द्रमाको उमेर",moonAge)];
    // next full and new moon, sankranti
    try{if(ms&&PX?.elongation){const find=(target)=>{const f=t=>((PX.elongation(t)-target+540)%360)-180;let a=ms,fa=f(a);for(let k=1;k<=24*31;k++){const b=ms+k*36e5,fb=f(b);if(fa<0&&fb>=0&&fb-fa<90){let lo=a,hi=b;for(let r=0;r<30;r++){const mid=(lo+hi)/2;if(f(mid)<0)lo=mid;else hi=mid}return hi}a=b;fa=fb}return null};
      t2.push(row("आगामी पूर्णिमा",when(find(180))),row("आगामी औँसी",when(find(0))))}}catch{}
    {const tn=live?.tithi?.number;if(tn){const k=((tn-1)%15);t2.push(sub("तिथि, योग र करणको स्वभाव"),row("तिथि प्रकार",TITHI_TYPE[k%5]+" तिथि"),row("तिथिका देवता",tn===30?"पितृ":TITHI_DEITY[k]))}
      const yg=has(ctx.yoga)?ctx.yoga:live?.yoga?.name;if(yg)t2.push(row("योगको स्वभाव",YOGA_BAD.includes(yg)?"अशुभ योग":"शुभ योग"));
      const kr=has(ctx.karana)?ctx.karana:live?.karana?.name;if(kr)t2.push(row("करण प्रकार",STHIRA_KARANA.includes(kr)?"स्थिर करण":"चर करण"),row("भद्रा (विष्टि)",/विष्टि|भद्रा/.test(kr)?"लागेको छ":"छैन"));
      if(ni>=0)t2.push(sub("नक्षत्रको स्वभाव"),row("योनि",NAK_YONI[ni]),row("नाडी",NADI[ni%6]+" नाडी"));
      if(moonR)t2.push(row("चन्द्र राशिको तत्त्व · स्वभाव",(TATTVA[moonR]||"")+" तत्त्व · "+(RNATURE[moonR]||"")+" राशि"));
      const ml=live&&Number.isFinite(live.moonLongitudeSidereal)?((live.moonLongitudeSidereal%360)+360)%360:null;
      t2.push(sub("दिनका विचार"));
      if(ml!=null){t2.push(row("पञ्चक",ml>=300?"लागेको छ (चन्द्रमा धनिष्ठा–रेवती)":"छैन"));t2.push(row("गण्डमूल नक्षत्र",[0,8,9,17,18,26].includes(nakIdx(ml))?"हो ("+NAK_LIST[nakIdx(ml)]+")":"होइन"))}
      const wdi=WD.indexOf(ctx.weekday);if(wdi>=0)t2.push(row("दिशाशूल",DISHA_SHOOL[wdi]+" (आज यता यात्रा सुरु नगर्ने चलन)"))}
    try{if(ms&&window.MeroSky){const tp=MeroSky.tithiProgress(ms);if(Number.isFinite(tp.start))t2.splice(3,0,row("तिथि सुरु",when(tp.start)),row("तिथि बितेको",N(Math.round(tp.pct))+"% · बाँकी "+dur((tp.end-ms)/60000)));
      const days=MeroSky.daysAhead(ms,lat,lon,8),today=days[0];const vt=today.items.map(i=>i.name).join(", ");t2.push(row("आजका व्रत / पर्व",vt||"छैन"));
      const up=days.slice(1).filter(d=>d.items.length);if(up.length)t2.push(sub("आगामी ७ दिनका पर्व र व्रत"),'<div class="ds-fest">'+up.map(d=>'<div><b>'+esc(N(d.d)+" "+AD[d.m-1]+" · "+WD[new Date(Date.UTC(d.y,d.m-1,d.d)).getUTCDay()])+'</b><span>'+d.items.map(i=>'<em class="'+i.kind+'">'+esc(i.name)+'</em>').join("")+'</span></div>').join("")+'</div><p class="ds-note">पर्वका मिति गणनाबाट निकालिएका हुन्; आधिकारिक पात्रोसँग मिलाउनुहोस्।</p>')}}catch(e){console.warn(e)}
    try{if(ms&&PX?.longitudes){const sun=t=>PX.longitudes(t).sun;const cur=sun(ms),next=(Math.floor(cur/30)+1)*30;let a=ms;for(let k=1;k<=4*33;k++){const b=ms+k*6*36e5;let sb=sun(b);if(sb<cur)sb+=360;if(sb>=next){let lo=a,hi=b;for(let r=0;r<30;r++){const mid=(lo+hi)/2;let sm=sun(mid);if(sm<cur)sm+=360;if(sm<next)lo=mid;else hi=mid}const RS=["मेष","वृष","मिथुन","कर्कट","सिंह","कन्या","तुला","वृश्चिक","धनु","मकर","कुम्भ","मीन"];t2.push(row("आगामी संक्रान्ति",RS[(next/30)%12]+" संक्रान्ति · "+when(hi)));break}a=b}
      const prev=PX.sankrantiBefore?PX.sankrantiBefore(ms):null;if(Number.isFinite(prev))t2.push(row("पछिल्लो संक्रान्ति",when(prev)))}}catch{}
    // 3. sun and muhurta
    const toMin=v=>{const m=String(v||"").match(/(?:T|^)(\d{1,2}):(\d{2})/);return m?Number(m[1])*60+Number(m[2]):null};
    let sr=toMin(ctx.sunrise),ss=toMin(ctx.sunset);
    try{if(ms&&PX?.sunTimes&&P1){const st=PX.sunTimes(P1.y,P1.m,P1.d,lat,lon);if(Number.isFinite(st.sunriseMs))sr=minOf(st.sunriseMs);if(Number.isFinite(st.sunsetMs))ss=minOf(st.sunsetMs)}}catch{}
    const t3=[row("सूर्योदय",clk(sr)),row("सूर्यास्त",clk(ss))];
    if(sr!=null&&ss!=null&&ss>sr){const len=ss-sr,mid=sr+len/2,mu=len/15,seg=len/8,wd=WD.indexOf(ctx.weekday);
      t3.push(row("मध्याह्न",clk(mid)),row("दिनमान",dur(len)),row("रात्रिमान",dur(1440-len)),row("घडी / पला",ctx.ghadiPala));
      if(P1){const now=P1.h*60+P1.mi;t3.push(row("लेख्दाको समय",now<sr?"सूर्योदय हुन "+dur(sr-now)+" बाँकी":now<ss?"सूर्योदयदेखि "+dur(now-sr)+" · सूर्यास्त हुन "+dur(ss-now)+" बाँकी":"सूर्यास्त भएको "+dur(now-ss)))}
      try{if(ms&&PX?._internals?.sunAltitude){const alt=PX._internals.sunAltitude(ms,lat,lon);if(Number.isFinite(alt))t3.push(row("सूर्यको उचाइ (लेख्दा)",N(alt.toFixed(1))+"°"+(alt<0?" (क्षितिजमुनि)":"")))}}catch{}
      t3.push(sub("मुहूर्त तथा काल"),row("ब्राह्म मुहूर्त",clk(sr-96)+" – "+clk(sr-48)),row("अभिजित मुहूर्त",clk(mid-mu/2)+" – "+clk(mid+mu/2)),row("गोधूलि बेला",clk(ss-12)+" – "+clk(ss+12)));
      if(wd>=0){const DUR={0:[14],1:[9,12],2:[4],3:[8],4:[6,12],5:[4,9],6:[1,2]}[wd];{const rs=[];DUR.forEach(k=>{const last=rs[rs.length-1];if(last&&last[1]===k-1)last[1]=k;else rs.push([k,k])});t3.push(row("दुर्मुहूर्त",rs.map(([a,b])=>clk(sr+mu*(a-1))+" – "+clk(sr+mu*b)).join(", ")))}
        const DAYC=["उद्वेग","चर","लाभ","अमृत","काल","शुभ","रोग"],NIGHTC=["शुभ","अमृत","चर","रोग","काल","लाभ","उद्वेग"],GOOD={"अमृत":1,"शुभ":1,"लाभ":1,"चर":1},ds=[0,3,6,2,5,1,4][wd],nsx=[0,2,4,6,1,3,5][wd],nlen=1440-len,nseg=nlen/8;
        const dayList=Array.from({length:8},(_,k)=>DAYC[(ds+k)%7]),nightList=Array.from({length:8},(_,k)=>NIGHTC[(nsx+k)%7]);
        const P2=ms?parts(ms):null,nowm=P2?P2.h*60+P2.mi:null;let curC="";if(nowm!=null){if(nowm>=sr&&nowm<ss)curC=dayList[Math.floor((nowm-sr)/seg)];else{const since=(nowm-ss+1440)%1440;curC=nightList[Math.min(7,Math.floor(since/nseg))]}}
        const HORA=["सूर्य","शुक्र","बुध","चन्द्र","शनि","बृहस्पति","मङ्गल"],startH=HORA.indexOf(VAAR_LORD[wd]);let curH="";if(nowm!=null&&startH>=0){let idx;if(nowm>=sr&&nowm<ss)idx=Math.floor((nowm-sr)/(len/12));else{const since=(nowm-ss+1440)%1440;idx=12+Math.floor(since/(nlen/12))}if(nowm<sr)idx-=24;curH=HORA[((startH+idx)%7+7)%7]}
        t3.push(sub("चौघडिया र होरा"),row("लेख्दाको चौघडिया",curC?curC+(GOOD[curC]?" (शुभ)":" (अशुभ)"):""),row("लेख्दाको होरा",curH?curH+" होरा":""));
        if(nowm!=null){const slots=[...dayList.map((c,k)=>({c,t:sr+seg*k})),...nightList.map((c,k)=>({c,t:ss+nseg*k}))];const nx=slots.find(x=>x.t>nowm&&["अमृत","शुभ","लाभ"].includes(x.c));if(nx)t3.push(row("अर्को शुभ चौघडिया",nx.c+" · "+clk(nx.t%1440)));
          if(startH>=0){const GOODH=["बृहस्पति","शुक्र","बुध","चन्द्र"];for(let k=0;k<24;k++){const st0=k<12?sr+k*len/12:ss+(k-12)*nlen/12;if(st0<=nowm)continue;const hn=HORA[(startH+k)%7];if(GOODH.includes(hn)){t3.push(row("अर्को शुभ होरा",hn+" होरा · "+clk(st0%1440)));break}}}}
        const segs=[];const add=(a,b,cls,label)=>{if(a!=null&&b!=null)segs.push({a:((a%1440)+1440)%1440,b:((b%1440)+1440)%1440,cls,label})};
        add(sr-96,sr-48,"g","ब्राह्म");add(mid-mu/2,mid+mu/2,"g","अभिजित");{const rk2=[8,2,7,5,6,4,3][wd],yg2=[5,4,3,2,1,7,6][wd],gk2=[7,6,5,4,3,2,1][wd];add(sr+seg*(rk2-1),sr+seg*rk2,"r","राहु");add(sr+seg*(yg2-1),sr+seg*yg2,"o","यम");add(sr+seg*(gk2-1),sr+seg*gk2,"o","गुलिक")}
        const pc=m=>(m/1440*100).toFixed(2)+"%";
        t3.push(sub("दिनको काल-रेखा"),'<div class="ds-timeline" role="img" aria-label="दिनभरका शुभ र अशुभ कालको रेखा"><div class="tl-day" style="left:'+pc(sr)+';width:'+pc(len)+'"></div>'+segs.filter(x=>x.b>x.a).map(x=>'<div class="tl-seg '+x.cls+'" style="left:'+pc(x.a)+';width:'+pc(x.b-x.a)+'" title="'+esc(x.label)+'"></div>').join("")+(nowm!=null?'<div class="tl-now" style="left:'+pc(nowm)+'"></div>':"")+'<div class="tl-ticks"><span>१२</span><span>६</span><span>१२</span><span>६</span><span>१२</span></div></div><div class="ds-legend"><span class="g">शुभ (ब्राह्म, अभिजित)</span><span class="r">राहुकाल</span><span class="o">यमगण्ड, गुलिक</span><span class="n">लेख्दाको समय</span></div>');
        t3.push('<div class="ds-chog"><div><b>दिनको चौघडिया</b>'+dayList.map((c,k)=>'<span class="'+(GOOD[c]?"g":"b")+'">'+clk(sr+seg*k)+" "+c+'</span>').join("")+'</div><div><b>रातको चौघडिया</b>'+nightList.map((c,k)=>'<span class="'+(GOOD[c]?"g":"b")+'">'+clk(ss+nseg*k)+" "+c+'</span>').join("")+'</div></div>');
        const rk=[8,2,7,5,6,4,3][wd],yg=[5,4,3,2,1,7,6][wd],gk=[7,6,5,4,3,2,1][wd],span=p=>clk(sr+seg*(p-1))+" – "+clk(sr+seg*p);t3.push(row("राहुकाल",span(rk)),row("यमगण्ड",span(yg)),row("गुलिक काल",span(gk)))}}
    else t3.push(row("घडी / पला",ctx.ghadiPala));
    try{if(ms&&window.MeroSky){const tw=MeroSky.twilight(ms,lat,lon),c2=t=>Number.isFinite(t)?clk(minOf(t)):"";
      t3.push(sub("सन्ध्या, स्वर्णिम र नीलो समय"),row("खगोलीय · नौसेना · नागरिक सन्ध्या (बिहान)",[c2(tw.dawnAstro),c2(tw.dawnNaut),c2(tw.dawnCivil)].filter(Boolean).join(" · ")),row("नागरिक · नौसेना · खगोलीय सन्ध्या (साँझ)",[c2(tw.duskCivil),c2(tw.duskNaut),c2(tw.duskAstro)].filter(Boolean).join(" · ")),row("स्वर्णिम घण्टा (golden hour)",[c2(tw.goldenMorningEnd)?"बिहान सूर्योदय – "+c2(tw.goldenMorningEnd):"",c2(tw.goldenEveningStart)?c2(tw.goldenEveningStart)+" – सूर्यास्त":""].filter(Boolean).join(" · ")),row("नीलो घण्टा (blue hour)",[c2(tw.blueMorningStart)&&c2(tw.blueMorningEnd)?c2(tw.blueMorningStart)+" – "+c2(tw.blueMorningEnd):"",c2(tw.blueEveningStart)&&c2(tw.blueEveningEnd)?c2(tw.blueEveningStart)+" – "+c2(tw.blueEveningEnd):""].filter(Boolean).join(" · ")));
      if(P1){const ch=MeroSky.dayLengthChange(P1.y,P1.m,P1.d,lat,lon);if(Number.isFinite(ch))t3.push(row("हिजोभन्दा दिन",Math.abs(ch)<0.1?"उत्तिकै लामो":N(Math.abs(ch).toFixed(1))+" मिनेट "+(ch<0?"छोटो":"लामो")))}}}catch(e){console.warn(e)}
    const tSky=[];try{if(ms&&window.MeroSky){const md=MeroSky.moonDay(ms,lat,lon),c2=t=>Number.isFinite(t)?clk(minOf(t)):"आज हुँदैन";
      tSky.push(row("चन्द्रोदय",c2(md.rise)),row("चन्द्रास्त",c2(md.set)),row("लेख्दा जूनको स्थिति",md.alt<0?"क्षितिजमुनि ("+N(md.alt.toFixed(0))+"°)":N(md.alt.toFixed(0))+"° उचाइ · "+DIR8[Math.round(md.az/45)%8]+" दिशा"),row("पृथ्वीबाट जूनको दूरी",N(Math.round(md.distKm).toLocaleString("en-IN"))+" km · "+(md.closeness<0.15?"धेरै नजिक (सुपरमुन जस्तो)":md.closeness>0.85?"धेरै टाढा (माइक्रोमुन)":"सामान्य")));
      const vp=MeroSky.visiblePlanets(ms,lat,lon),eve=vp.filter(p=>p.evening),mor=vp.filter(p=>p.morning);
      tSky.push(sub("आज देखिने ग्रह (अनुमानित)"),row("साँझ (सूर्यास्तको १ घण्टापछि)",eve.map(p=>p.name+" · "+DIR8[Math.round(p.evening.az/45)%8]+" "+N(Math.round(p.evening.alt))+"°").join(", ")||"कुनै छैन"),row("बिहान (सूर्योदयको १ घण्टाअघि)",mor.map(p=>p.name+" · "+DIR8[Math.round(p.morning.az/45)%8]+" "+N(Math.round(p.morning.alt))+"°").join(", ")||"कुनै छैन"));
      vp.forEach(p=>tSky.push(row(p.name+" उदाउने · अस्ताउने",[Number.isFinite(p.rise)?clk(minOf(p.rise)):"",Number.isFinite(p.set)?clk(minOf(p.set)):""].map(x=>x||"—").join(" · "))));
      tSky.push('<p class="ds-note">ग्रहको अक्षांश बेवास्ता गरिएकाले समय केही मिनेट फरक पर्न सक्छ।</p>')}}catch(e){console.warn(e)}
    // 4. planets
    let planets=[];try{if(ms&&PX?.planetaryPositions)planets=PX.planetaryPositions(ms)}catch{}if(!planets.length)planets=ctx.planets||[];
    const EXALT={"सूर्य":"मेष","चन्द्र":"वृष","मङ्गल":"मकर","बुध":"कन्या","बृहस्पति":"कर्कट","शुक्र":"मीन","शनि":"तुला","राहु":"वृष","केतु":"वृश्चिक"},DEBIL={"सूर्य":"तुला","चन्द्र":"वृश्चिक","मङ्गल":"कर्कट","बुध":"मीन","बृहस्पति":"मकर","शुक्र":"कन्या","शनि":"मेष","राहु":"वृश्चिक","केतु":"वृष"},OWN={"सूर्य":["सिंह"],"चन्द्र":["कर्कट"],"मङ्गल":["मेष","वृश्चिक"],"बुध":["मिथुन","कन्या"],"बृहस्पति":["धनु","मीन"],"शुक्र":["वृष","तुला"],"शनि":["मकर","कुम्भ"]};
    const sunP=planets.find(g=>g.name==="सूर्य"),COMB={"चन्द्र":12,"मङ्गल":17,"बुध":14,"बृहस्पति":11,"शुक्र":10,"शनि":15};
    const isComb=g=>{if(!sunP||!COMB[g.name])return false;let lim=COMB[g.name];if(g.retrograde&&g.name==="बुध")lim=12;if(g.retrograde&&g.name==="शुक्र")lim=8;const d=Math.abs(((Number(g.longitude)-Number(sunP.longitude)+540)%360)-180);return d<lim};
    const state=g=>{const b=EXALT[g.name]===g.rashi?"उच्च":DEBIL[g.name]===g.rashi?"नीच":(OWN[g.name]||[]).includes(g.rashi)?"स्वराशि":"";const c=isComb(g)?"अस्त":"";return [b,c].filter(Boolean).join(" · ")||"—"};
    const ptable=planets.length?'<div class="ds-table" role="table" aria-label="नवग्रहको स्थिति"><div class="ds-tr ds-th" role="row"><span role="columnheader">ग्रह</span><span role="columnheader">राशि · अंश</span><span role="columnheader">नक्षत्र · पाद</span><span role="columnheader">अवस्था</span><span role="columnheader">गति</span></div>'+planets.map(g=>{const l=Number(g.longitude),nk=Number.isFinite(l)?NAK_LIST[nakIdx(l)]+" · "+N(padaOf(l)):"",deg=Number.isFinite(Number(g.degree))?N(Math.floor(g.degree))+"° "+N(Math.floor(g.degree%1*60))+"′":esc(g.degreeText||""),st=state(g);return '<div class="ds-tr" role="row"><span role="cell"><b>'+esc(g.name)+'</b></span><span role="cell">'+esc(g.rashi||"")+' '+deg+'</span><span role="cell">'+esc(nk)+'</span><span role="cell" class="'+(st==="उच्च"?"ds-good":st==="नीच"?"ds-retro":"")+'">'+st+'</span><span role="cell" class="'+(g.retrograde?"ds-retro":"")+'">'+(g.retrograde?"वक्री":"मार्गी")+'</span></div>'}).join("")+'</div>':"";
    const groups={};planets.forEach(g=>{(groups[g.rashi]=groups[g.rashi]||[]).push(g.name)});const conj=Object.entries(groups).filter(([,v])=>v.length>1).map(([r,v])=>r+": "+v.join(", ")).join(" · ");
    const dist=planets.filter(g=>Number.isFinite(g.distanceAU)).map(g=>row(g.name+" (पृथ्वीबाट दूरी)",N(g.distanceAU.toFixed(2))+" AU · "+N((g.distanceAU*14.96).toFixed(1))+" करोड km"));
    const prow=[row("एउटै राशिमा ग्रह (युति)",conj),row("अस्त ग्रह (सूर्यको नजिक)",planets.filter(isComb).map(g=>g.name).join(", ")||"छैन"),row("राशिका स्वामी",planets.filter(g=>RASHI_LORD[g.rashi]).map(g=>g.name+" → "+RASHI_LORD[g.rashi]).join(" · ")),row("वक्री ग्रह",planets.filter(g=>g.retrograde&&!/राहु|केतु/.test(g.name)).map(g=>g.name).join(", ")||"छैन"),row("अयनांश (लाहिरी)",live&&Number.isFinite(live.ayanamsa)?N(Math.floor(live.ayanamsa))+"° "+N(Math.floor(live.ayanamsa%1*60))+"′":""),...dist];
    const pextra=ptable?ptable+'<dl class="ds-after">'+prow.join("")+'</dl><p class="ds-note">निरयन स्थिति · लेखेको क्षणको गणना</p>':"";
    // 5. weather
    const n1=v=>Number.isFinite(Number(v))?N(Number(v).toFixed(1)):"",r0=v=>Number.isFinite(Number(v))?N(Math.round(v)):"";
    const tNum=parseFloat(String(ctx.weatherTemp||"").replace(/[०-९]/g,d=>"०१२३४५६७८९".indexOf(d)));
    const beaufort=k=>k<1?"शान्त":k<6?"मन्द हावा":k<12?"हल्का हावा":k<20?"सामान्य हावा":k<29?"मध्यम हावा":k<39?"तेज हावा":k<50?"बलियो हावा":"आँधी";
    const dewFeel=d=>d<10?"सुक्खा, आरामदायी":d<16?"आरामदायी":d<18?"अलि ओसिलो":d<21?"ओसिलो":"उकुसमुकुस";
    const uvCat=u=>u<3?"न्यून":u<6?"मध्यम":u<8?"उच्च":u<11?"अति उच्च":"चरम";
    const visCat=v=>v>=10000?"स्पष्ट":v>=4000?"सामान्य":v>=1000?"धुम्मिलो":"हुस्सु / कुहिरो";
    const cloudCat=c=>c<10?"सफा आकाश":c<50?"आंशिक बादल":c<90?"धेरै बादल":"पूर्ण बादल";
    const t5=[row("तापक्रम",ctx.weatherTemp),row("महसुस हुने",r0(ctx.apparentTemperature)?r0(ctx.apparentTemperature)+"°C"+(Number.isFinite(tNum)&&Number.isFinite(ctx.apparentTemperature)?(ctx.apparentTemperature<tNum-1?" · हावाले बढी चिसो":ctx.apparentTemperature>tNum+1?" · आर्द्रताले बढी तातो":""):""):""),row("अवस्था",ctx.weatherCondition),
      row("न्यूनतम / अधिकतम",Number.isFinite(ctx.tempMin)&&Number.isFinite(ctx.tempMax)?r0(ctx.tempMin)+"° / "+r0(ctx.tempMax)+"° · दिनभरको फरक "+r0(ctx.tempMax-ctx.tempMin)+"°":""),
      row("आर्द्रता",Number.isFinite(ctx.humidity)?r0(ctx.humidity)+"%":""),row("शीतबिन्दु",Number.isFinite(ctx.dewPointC)?r0(ctx.dewPointC)+"° · "+dewFeel(ctx.dewPointC):""),
      row("हावा",Number.isFinite(ctx.windKmh)?n1(ctx.windKmh)+" km/h · "+beaufort(ctx.windKmh)+(Number.isFinite(ctx.windDirection)?" · "+DIR8[Math.round(ctx.windDirection/45)%8]+" ("+r0(ctx.windDirection)+"°) बाट":""):""),row("हावाको झोक्का",Number.isFinite(ctx.windGustKmh)?n1(ctx.windGustKmh)+" km/h":""),
      row("वर्षा",Number.isFinite(ctx.precipitation)?n1(ctx.precipitation)+" mm":""),row("वर्षा सम्भावना",Number.isFinite(ctx.rainProbability)?r0(ctx.rainProbability)+"%":""),row("बादल",Number.isFinite(ctx.cloudCover)?r0(ctx.cloudCover)+"% · "+cloudCat(ctx.cloudCover):""),
      row("वायुचाप",Number.isFinite(ctx.pressureHpa)?r0(ctx.pressureHpa)+" hPa":""),row("दृश्यता",Number.isFinite(ctx.visibilityM)?n1(ctx.visibilityM/1000)+" km · "+visCat(ctx.visibilityM):""),
      row("वायु गुणस्तर (AQI)",Number.isFinite(ctx.usAqi)?r0(ctx.usAqi)+(typeof aqiCategory==="function"?" · "+aqiCategory(ctx.usAqi):""):""),row("PM2.5",Number.isFinite(ctx.pm25)?n1(ctx.pm25)+" µg/m³"+(ctx.pm25>15?" · WHO दैनिक सीमा (१५) भन्दा "+N((ctx.pm25/15).toFixed(1))+" गुणा":""):""),
      row("UV सूचकांक",Number.isFinite(ctx.uvIndex)?n1(ctx.uvIndex)+" · "+uvCat(ctx.uvIndex):""),...(()=>{const out=[];const T=tNum,RH=Number(ctx.humidity),W=Number(ctx.windKmh),Td=Number(ctx.dewPointC),A=Number(ctx.altitudeM);
        if(Number.isFinite(T)&&Number.isFinite(W)&&T<=10&&W>4.8){const wc=13.12+0.6215*T-11.37*W**0.16+0.3965*T*W**0.16;out.push(row("हावाले गर्दा चिसो (wind chill)",N(Math.round(wc))+"°C"))}
        if(Number.isFinite(T)&&Number.isFinite(RH)&&T>=27){const F=T*9/5+32,hi=-42.379+2.04901523*F+10.14333127*RH-.22475541*F*RH-.00683783*F*F-.05481717*RH*RH+.00122874*F*F*RH+.00085282*F*RH*RH-.00000199*F*F*RH*RH;out.push(row("ताप सूचकांक (heat index)",N(Math.round((hi-32)*5/9))+"°C"))}
        if(Number.isFinite(T)&&Number.isFinite(RH)){const ah=6.112*Math.exp(17.67*T/(T+243.5))*RH*2.1674/(273.15+T);out.push(row("निरपेक्ष आर्द्रता",N(ah.toFixed(1))+" ग्राम पानी प्रति घनमिटर"))}
        if(Number.isFinite(T)&&Number.isFinite(Td)){const gap=T-Td;out.push(row("बादलको आधार उचाइ (अनुमान)",N(Math.round(gap*125/10)*10)+" मिटर जमिनबाट"),row("कुहिरो/हुस्सुको सम्भावना",gap<=2.5?"उच्च":gap<=5?"मध्यम":"न्यून"))}
        if(Number.isFinite(A)&&A>0){const ratio=Math.exp(-A/8434);out.push(row("यो उचाइमा हावाको चाप",N(Math.round(1013.25*ratio))+" hPa (समुद्र सतहको "+N(Math.round(ratio*100))+"%)"),row("अक्सिजन उपलब्धता",N(Math.round(ratio*100))+"% (समुद्र सतहको तुलनामा)"),row("पानी उम्लिने तापक्रम",N((100-A/300).toFixed(1))+"°C"))}
        return out})(),row("सुझाव",ctx.suggestion),row("मौसम अद्यावधिक",String(ctx.weatherUpdated||"").replace(/^अद्यावधिक\s*/,""))];
    // 6. location
    const dms=(v,pos,neg)=>{let t=Math.round(Math.abs(v)*36000);const d=Math.floor(t/36000);t-=d*36000;const m=Math.floor(t/600);t-=m*600;return N(d)+"° "+N(m)+"′ "+N((t/10).toFixed(1))+"″ "+(v>=0?pos:neg)};
    const hav=(a1,o1,a2,o2)=>{const R=6371,rad=Math.PI/180,dl=(a2-a1)*rad,dn=(o2-o1)*rad,x=Math.sin(dl/2)**2+Math.cos(a1*rad)*Math.cos(a2*rad)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(x))};
    const bear=(a1,o1,a2,o2)=>{const rad=Math.PI/180,y=Math.sin((o2-o1)*rad)*Math.cos(a2*rad),x=Math.cos(a1*rad)*Math.sin(a2*rad)-Math.sin(a1*rad)*Math.cos(a2*rad)*Math.cos((o2-o1)*rad);return (Math.atan2(y,x)/rad+360)%360};
    const hasLL=Number.isFinite(ctx.latitude)&&Number.isFinite(ctx.longitude);
    const t6=[row("स्थान",ctx.place),row("स्रोत",ctx.locationMode),row("अक्षांश",hasLL?N(Number(ctx.latitude).toFixed(6))+"° · "+dms(ctx.latitude,"उत्तर","दक्षिण"):""),row("देशान्तर",hasLL?N(Number(ctx.longitude).toFixed(6))+"° · "+dms(ctx.longitude,"पूर्व","पश्चिम"):""),
      row("उचाइ",Number.isFinite(ctx.altitudeM)?r0(ctx.altitudeM)+" मिटर · "+r0(ctx.altitudeM*3.28084)+" फिट":""),row("GPS शुद्धता",Number.isFinite(ctx.accuracyM)?"±"+r0(ctx.accuracyM)+" मिटर":""),row("मेरो गति (GPS)",Number.isFinite(ctx.speedKmh)?n1(ctx.speedKmh)+" km/h":""),row("हावाको गति",Number.isFinite(Number(ctx.windKmh))&&ctx.windKmh!==""?n1(Number(ctx.windKmh))+" km/h"+(Number.isFinite(Number(ctx.windDirection))&&ctx.windDirection!==""?" · "+DIR8[Math.round(Number(ctx.windDirection)/45)%8]+"बाट":""):"")];
    if(hasLL){const d=hav(27.7172,85.3240,ctx.latitude,ctx.longitude);if(d>1)t6.push(row("काठमाडौँबाट",N(Math.round(d))+" km · "+DIR8[Math.round(bear(27.7172,85.3240,ctx.latitude,ctx.longitude)/45)%8]+" दिशा"));
      const off=(ctx.longitude-86.25)*4;t6.push(row("स्थानीय सौर समय",Math.abs(off)<1?"नेपाल समयसँगै":"नेपाल समयभन्दा "+N(Math.round(Math.abs(off)))+" मिनेट "+(off<0?"पछि":"अगाडि")))}
    if(hasLL){const A="23456789CFGHJMPQRVWX";let la=Math.min(179.999999,ctx.latitude+90),lo=((ctx.longitude+180)%360+360)%360,res=20,code="";for(let k=0;k<5;k++){const a=Math.floor(la/res),o=Math.floor(lo/res);la-=a*res;lo-=o*res;code+=A[a]+A[o];if(k===3)code+="+";res/=20}t6.push(row("Plus Code (Google Maps मा खोज्न मिल्ने)",code))}
    if(hasLL)t6.push('<div class="ds-map" id="dsMap" data-lat="'+ctx.latitude+'" data-lon="'+ctx.longitude+'" role="img" aria-label="पोस्ट लेखेको ठाउँको नक्सा"></div>');
    t6.push(row("समय क्षेत्र",(ctx.timezone||"Asia/Kathmandu")+" · UTC+०५:४५"));
    // ---- extra weather & environment ----
    {const X=ctx.wxExtra||{},T=X.today||{},M=X.tomorrow||{},Ai=X.air||{},F=v=>Number.isFinite(Number(v)),Y=X.yesterday||{};
      if(F(Y.temperature_2m_max)&&F(T.temperature_2m_max)){const dmax=T.temperature_2m_max-Y.temperature_2m_max,dmin=T.temperature_2m_min-Y.temperature_2m_min;const word=x=>Math.abs(x)<0.5?"उत्तिकै":N(Math.abs(x).toFixed(1))+"° "+(x<0?"चिसो":"तातो");t5.splice(1,0,row("हिजोसँग तुलना","दिउँसो हिजोभन्दा "+word(dmax)+" · राति "+word(dmin)),row("हिजोको न्यूनतम / अधिकतम",r0(Y.temperature_2m_min)+"° / "+r0(Y.temperature_2m_max)+"°"+(F(Y.precipitation_sum)?" · वर्षा "+n1(Y.precipitation_sum)+" mm":"")))}
      const hrs=sec2=>F(sec2)?N(Math.floor(sec2/3600))+" घण्टा "+N(Math.round(sec2%3600/60))+" मिनेट":"";
      const wxName=c=>typeof WX_TEXT!=="undefined"&&WX_TEXT[c]?WX_TEXT[c]:"";
      const temp=[row("आजको महसुस न्यूनतम / अधिकतम",F(T.apparent_temperature_min)&&F(T.apparent_temperature_max)?r0(T.apparent_temperature_min)+"° / "+r0(T.apparent_temperature_max)+"°":""),row("८० मिटर माथिको तापक्रम",F(X.temperature_80m)?n1(X.temperature_80m)+"°C":""),row("हिमरेखा (० डिग्रीको उचाइ)",F(X.freezing_level_height)?r0(X.freezing_level_height)+" मिटर":"")];
      if(temp.join(""))t5.push(sub("तापक्रम थप"),...temp);
      const wind=[row("८० मिटर उचाइमा हावा",F(X.wind_speed_80m)?n1(X.wind_speed_80m)+" km/h"+(F(X.wind_direction_80m)?" · "+DIR8[Math.round(X.wind_direction_80m/45)%8]+" बाट":""):""),row("आजको अधिकतम हावा / झोक्का",F(T.wind_speed_10m_max)?n1(T.wind_speed_10m_max)+" / "+n1(T.wind_gusts_10m_max)+" km/h":""),row("आजको मुख्य हावाको दिशा",F(T.wind_direction_10m_dominant)?DIR8[Math.round(T.wind_direction_10m_dominant/45)%8]+" बाट":""),row("समुद्र सतहमा मिलाइएको चाप",F(X.pressure_msl)?r0(X.pressure_msl)+" hPa":""),row("हावाको अस्थिरता (CAPE)",F(X.cape)?r0(X.cape)+" J/kg · "+(X.cape<300?"स्थिर, मेघगर्जन सम्भावना न्यून":X.cape<1000?"हल्का अस्थिर":X.cape<2500?"अस्थिर, मेघगर्जन सम्भव":"धेरै अस्थिर, कडा मेघगर्जन सम्भव"):"")];
      if(wind.join(""))t5.push(sub("हावा र वायुमण्डल"),...wind);
      const rain=[row("अहिलेको वर्षा सम्भावना",F(X.precipitation_probability)?r0(X.precipitation_probability)+"%":""),row("झरी / बौछार (यो घण्टा)",F(X.rain)||F(X.showers)?n1(X.rain||0)+" / "+n1(X.showers||0)+" mm":""),row("हिमपात (यो घण्टा)",F(X.snowfall)&&X.snowfall>0?n1(X.snowfall)+" cm":""),row("हिउँको गहिराइ",F(X.snow_depth)&&X.snow_depth>0?n1(X.snow_depth*100)+" cm":""),row("आज बाँकी समयमा वर्षा",F(X.restOfDayPrecip)?n1(X.restOfDayPrecip)+" mm":""),row("आजको जम्मा वर्षा",F(T.precipitation_sum)?n1(T.precipitation_sum)+" mm"+(F(T.precipitation_hours)?" · "+N(Math.round(T.precipitation_hours))+" घण्टा":""):""),row("आजको हिमपात",F(T.snowfall_sum)&&T.snowfall_sum>0?n1(T.snowfall_sum)+" cm":"")];
      if(rain.join(""))t5.push(sub("वर्षा र हिउँ"),...rain);
      const cloud=[row("तल्लो बादल (० – २ km)",F(X.cloud_cover_low)?r0(X.cloud_cover_low)+"%":""),row("बीचको बादल (२ – ६ km)",F(X.cloud_cover_mid)?r0(X.cloud_cover_mid)+"%":""),row("माथिल्लो बादल (६ km भन्दा माथि)",F(X.cloud_cover_high)?r0(X.cloud_cover_high)+"%":"")];
      if(cloud.join(""))t5.push(sub("बादलका तह"),...cloud);
      const sun=[row("दिन वा रात",X.is_day===1?"दिन":X.is_day===0?"रात":""),row("आजको घाम लागेको समय",hrs(T.sunshine_duration)),row("आजको उज्यालो समय (दिनमान)",hrs(T.daylight_duration)),row("सौर्य विकिरण (अहिले)",F(X.shortwave_radiation)?r0(X.shortwave_radiation)+" W/m²"+(F(X.direct_radiation)?" · सिधा "+r0(X.direct_radiation)+" · छरिएको "+r0(X.diffuse_radiation):""):""),row("आजको जम्मा सौर्य ऊर्जा",F(T.shortwave_radiation_sum)?n1(T.shortwave_radiation_sum)+" MJ/m² (करिब "+n1(T.shortwave_radiation_sum/3.6)+" kWh/m²)":""),row("सफा आकाशमा UV",F(X.uv_index_clear_sky)?n1(X.uv_index_clear_sky):""),row("आजको अधिकतम UV",F(T.uv_index_max)?n1(T.uv_index_max)+" · "+uvCat(T.uv_index_max):"")];
      if(sun.join(""))t5.push(sub("घाम र सौर्य ऊर्जा"),...sun);
      const soil=[row("माटोको सतहको तापक्रम",F(X.soil_temperature_0cm)?n1(X.soil_temperature_0cm)+"°C":""),row("माटो (६ cm गहिराइ) तापक्रम",F(X.soil_temperature_6cm)?n1(X.soil_temperature_6cm)+"°C":""),row("माटोको चिस्यान (सतह)",F(X.soil_moisture_0_to_1cm)?n1(X.soil_moisture_0_to_1cm*100)+"% · "+(X.soil_moisture_0_to_1cm<.15?"सुक्खा":X.soil_moisture_0_to_1cm<.3?"सामान्य":"भिजेको"):""),row("माटोको चिस्यान (३–९ cm)",F(X.soil_moisture_3_to_9cm)?n1(X.soil_moisture_3_to_9cm*100)+"%":""),row("वाष्पीकरण (यो घण्टा)",F(X.evapotranspiration)?n1(X.evapotranspiration)+" mm":""),row("आजको सन्दर्भ वाष्पीकरण (ET₀)",F(T.et0_fao_evapotranspiration)?n1(T.et0_fao_evapotranspiration)+" mm · बालीलाई चाहिने पानीको सूचक":""),row("वाष्प दबाब कमी (VPD)",F(X.vapour_pressure_deficit)?n1(X.vapour_pressure_deficit)+" kPa · "+(X.vapour_pressure_deficit<.4?"धेरै ओसिलो":X.vapour_pressure_deficit<1.6?"बिरुवाका लागि उपयुक्त":"सुक्खा, बिरुवामा पानी चाहिने"):"")];
      if(soil.join(""))t5.push(sub("माटो र कृषि"),...soil);
      const air=[row("PM10",F(Ai.pm10)?n1(Ai.pm10)+" µg/m³":""),row("कार्बन मोनोअक्साइड (CO)",F(Ai.carbon_monoxide)?r0(Ai.carbon_monoxide)+" µg/m³":""),row("नाइट्रोजन डाइअक्साइड (NO₂)",F(Ai.nitrogen_dioxide)?n1(Ai.nitrogen_dioxide)+" µg/m³":""),row("सल्फर डाइअक्साइड (SO₂)",F(Ai.sulphur_dioxide)?n1(Ai.sulphur_dioxide)+" µg/m³":""),row("ओजोन (O₃)",F(Ai.ozone)?r0(Ai.ozone)+" µg/m³":""),row("धुलो",F(Ai.dust)?r0(Ai.dust)+" µg/m³":""),row("एरोसोल (AOD)",F(Ai.aerosol_optical_depth)?N(Number(Ai.aerosol_optical_depth).toFixed(2))+" · "+(Ai.aerosol_optical_depth<.2?"सफा":Ai.aerosol_optical_depth<.5?"धुम्म":"धेरै धुम्म"):""),row("युरोपेली AQI",F(Ai.european_aqi)?r0(Ai.european_aqi):"")];
      if(air.join(""))t5.push(sub("वायु प्रदूषणका तत्त्व"),...air);
      if(Array.isArray(X.next)&&X.next.length){t5.push(sub("आगामी घण्टाहरू"));t5.push('<div class="ds-hours">'+X.next.map(h=>{const hm=toMin(h.time);return '<span><b>'+esc(clk(hm))+'</b>'+(F(h.temp)?N(Math.round(h.temp))+"°":"")+'<small>'+esc(wxName(h.code))+'</small>'+(F(h.pp)?'<small>वर्षा '+N(Math.round(h.pp))+'%</small>':"")+'</span>'}).join("")+'</div>')}
      if(Array.isArray(X.week)&&X.week.length){t5.push(sub("आगामी ७ दिन"));t5.push('<div class="ds-week">'+X.week.map(w=>{const dt=new Date(w.date+"T12:00:00Z");return '<div><b>'+esc(WD[dt.getUTCDay()].replace("बार",""))+'</b><small>'+N(dt.getUTCDate())+'</small><span>'+esc(wxName(w.code))+'</span><em>'+(F(w.min)?N(Math.round(w.min))+"° / "+N(Math.round(w.max))+"°":"")+'</em>'+(F(w.pp)?'<small>वर्षा '+N(Math.round(w.pp))+'%</small>':"")+'</div>'}).join("")+'</div>')}
      if(M.date){t5.push(sub("भोलिको पूर्वानुमान"),row("मौसम",wxName(M.weather_code)),row("न्यूनतम / अधिकतम",F(M.temperature_2m_min)?r0(M.temperature_2m_min)+"° / "+r0(M.temperature_2m_max)+"°":""),row("वर्षा सम्भावना",F(M.precipitation_probability_max)?r0(M.precipitation_probability_max)+"%"+(F(M.precipitation_sum)?" · "+n1(M.precipitation_sum)+" mm":""):""),row("अधिकतम हावा",F(M.wind_speed_10m_max)?n1(M.wind_speed_10m_max)+" km/h":""),row("UV अधिकतम",F(M.uv_index_max)?n1(M.uv_index_max)+" · "+uvCat(M.uv_index_max):""),row("घाम लाग्ने समय",hrs(M.sunshine_duration)))}}
    // ---- extra GPS & address ----
    {const A=ctx.address||{},G=ctx.gpsFix||{},F=v=>Number.isFinite(Number(v))&&v!==null;
      const addr=[row("वडा",A.ward),row("टोल / बस्ती",A.locality),row("स्थानीय तह",A.municipality),row("जिल्ला",A.district),row("प्रदेश",A.province),row("देश",A.country?(A.country+(A.countryCode?" ("+A.countryCode+")":"")):""),row("हुलाक कोड",A.postcode),row("महादेश",A.continent)];
      if(addr.join(""))t6.splice(1,0,sub("ठेगाना"),...addr,sub("निर्देशाङ्क"));
      const fx=[row("GPS ले नापेको उचाइ",F(G.altitude)?r0(G.altitude)+" मिटर"+(F(G.altitudeAccuracy)?" (±"+r0(G.altitudeAccuracy)+" मिटर)":""):""),row("नक्साअनुसार जमिनको उचाइ",F(ctx.terrainElevationM)?r0(ctx.terrainElevationM)+" मिटर":""),row("GPS र नक्साको उचाइ फरक",F(G.altitude)&&F(ctx.terrainElevationM)?r0(Math.abs(G.altitude-ctx.terrainElevationM))+" मिटर":""),row("हिँडेको दिशा (heading)",F(G.heading)?r0(G.heading)+"° · "+DIR8[Math.round(G.heading/45)%8]+" तर्फ":""),row("GPS गति",F(G.speed)?n1(G.speed*3.6)+" km/h ("+n1(G.speed)+" m/s)":""),row("GPS ले स्थान लिएको समय",F(G.time)?when(G.time):"")];
      if(fx.join(""))t6.push(sub("GPS मापन"),...fx);
      if(hasLL){const az=(()=>{try{if(!ms)return null;const rad=Math.PI/180,d=ms/864e5+2440587.5-2451545,g=(357.529+.98560028*d)*rad,q=280.459+.98564736*d,L=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*rad,e=(23.439-.00000036*d)*rad,ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),dec=Math.asin(Math.sin(e)*Math.sin(L)),gmst=(18.697374558+24.06570982441908*d)%24,ha=((gmst*15+ctx.longitude)*rad-ra),la=ctx.latitude*rad,alt=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(ha)),azi=Math.atan2(-Math.sin(ha),Math.tan(dec)*Math.cos(la)-Math.sin(la)*Math.cos(ha));return {alt:alt/rad,az:(azi/rad+360)%360}}catch{return null}})();
        if(az)t6.push(sub("आकाशमा सूर्य (लेख्दाको क्षण)"),row("सूर्यको दिशा (azimuth)",N(Math.round(az.az))+"° · "+DIR8[Math.round(az.az/45)%8]),row("सूर्यको उचाइ",N(az.alt.toFixed(1))+"°"+(az.alt<0?" (क्षितिजमुनि)":"")));
        const hemi=(ctx.latitude>=0?"उत्तरी":"दक्षिणी")+" र "+(ctx.longitude>=0?"पूर्वी":"पश्चिमी")+" गोलार्ध";t6.push(row("गोलार्ध",hemi),row("भूमध्यरेखाबाट दूरी",N(Math.round(Math.abs(ctx.latitude)*111.32))+" km "+(ctx.latitude>=0?"उत्तर":"दक्षिण")))}}
    const body=sec("मिति तथा समय",t1)+sec("पञ्चाङ्ग",t2)+sec("सूर्य तथा मुहूर्त",t3)+sec("चन्द्रमा र आकाश",tSky)+sec("नवग्रह",[],pextra)+sec("मौसम तथा वातावरण",t5)+sec("स्थान तथा GPS",t6);
    return body||'<p class="ds-note">यस पानासँग दिनको विवरण सुरक्षित छैन।</p>'}

  // Overlays (दिनपत्र, photo/video viewer) close with their buttons, a tap outside, Esc, or the phone's back button/gesture.
  function openOverlay(box){let closed=false;const pop=()=>close(true);const key=e=>{if(e.key==="Escape"){e.preventDefault();close()}};
    function close(fromPop){if(closed)return;closed=true;window.removeEventListener("popstate",pop);document.removeEventListener("keydown",key,true);box.querySelectorAll("video").forEach(v=>{try{v.pause()}catch{}});box.remove();if(!fromPop&&history.state&&history.state.mdOverlay)history.back()}
    try{history.pushState({mdOverlay:true},"")}catch{}window.addEventListener("popstate",pop);document.addEventListener("keydown",key,true);box._close=close;{const host=$("#postViewDialog");(host&&host.open?host:document.body).appendChild(box)}return close}
  document.addEventListener("cancel",e=>{const d=e.target;if(!(d instanceof HTMLDialogElement))return;const ov=[...d.querySelectorAll(".day-sheet,.book-lightbox")].pop();if(ov&&ov._close){e.preventDefault();ov._close()}},true);
  function openDaySheet(entry){if(!entry)return;const box=document.createElement("div");box.className="day-sheet";box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-label","दिनपत्र");
    box.innerHTML='<div class="day-sheet-panel"><div class="day-sheet-head"><button type="button" class="day-sheet-back" aria-label="फर्कनुहोस्"><span aria-hidden="true">‹</span> फर्कनुहोस्</button><div class="day-sheet-title"><p>दिनपत्र</p><h2>'+esc(entry.title||"आजको डायरी")+'</h2></div><button type="button" class="day-sheet-close" aria-label="बन्द गर्नुहोस्">×</button></div><nav class="ds-index" aria-label="खण्डहरू"></nav><div class="day-sheet-body">'+daySheetHTML(entry.context)+'</div><div class="day-sheet-foot"><button type="button" class="day-sheet-done">बन्द गर्नुहोस्</button></div></div>';
    const close=openOverlay(box);box.querySelectorAll(".day-sheet-back,.day-sheet-close,.day-sheet-done").forEach(b=>b.onclick=()=>close());box.addEventListener("click",e=>{if(e.target===box)close()});const nav=box.querySelector(".ds-index"),bodyEl=box.querySelector(".day-sheet-body");const SHORT={"मिति तथा समय":"समय","पञ्चाङ्ग":"पञ्चाङ्ग","सूर्य तथा मुहूर्त":"मुहूर्त","चन्द्रमा र आकाश":"आकाश","नवग्रह":"ग्रह","मौसम तथा वातावरण":"मौसम","स्थान तथा GPS":"स्थान"};const chips=[];box.querySelectorAll(".ds-sec").forEach(sc=>{const b=document.createElement("button");b.type="button";b.textContent=SHORT[sc.dataset.title]||sc.dataset.title;b.setAttribute("aria-label",sc.dataset.title);b.onclick=()=>bodyEl.scrollTo({top:sc.offsetTop-bodyEl.offsetTop-4,behavior:"smooth"});nav.appendChild(b);chips.push([b,sc])});
    const mp=box.querySelector("#dsMap");if(mp){mp.classList.add("ds-map-top");bodyEl.prepend(mp);if(window.L){setTimeout(()=>{try{const la=+mp.dataset.lat,lo=+mp.dataset.lon,m=L.map(mp,{zoomControl:false,attributionControl:true,dragging:false,scrollWheelZoom:false,tap:false}).setView([la,lo],13);L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:"© OpenStreetMap"}).addTo(m);L.circleMarker([la,lo],{radius:8,color:"#fff",weight:2,fillColor:"#C40014",fillOpacity:1}).addTo(m)}catch(e){mp.remove()}},120)}else mp.remove()}
    const mark=()=>{const y=bodyEl.scrollTop+bodyEl.offsetTop+40;let cur=chips[0];chips.forEach(c=>{if(c[1].offsetTop<=y)cur=c});if(bodyEl.scrollTop+bodyEl.clientHeight>=bodyEl.scrollHeight-4)cur=chips[chips.length-1];chips.forEach(c=>c[0].classList.toggle("on",c===cur))};bodyEl.addEventListener("scroll",mark,{passive:true});mark();box.querySelector(".day-sheet-back").focus({preventScroll:true})}
  // पानाको सजिलो ढाँचा: **बोल्ड**, "# " शीर्षक, "- " सूची, "☐ / ☑" चेकलिस्ट (थिचेर चिन्ह लगाउन मिल्ने)
  // कविता: हरफ जस्ताको तस्तै, खाली लाइनले श्लोक छुट्टिने; कुनै बोल्ड/सूची रूपान्तरण छैन
  function poemBody(text){return String(text).replace(/\r/g,"").trim().split(/\n\s*\n/).map(st=>'<p class="poem-stanza">'+st.split("\n").map(l=>esc(l.trim())).join("<br>")+'</p>').join("")}
  function formatBody(text){let ck=0,inList=false;const out=[];const inline=t=>esc(t).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/(^|\s)_(.+?)_(?=\s|$)/g,"$1<i>$2</i>");
    String(text).split("\n").forEach(line=>{const m=line.match(/^\s*([☐☑])\s?(.*)$/);const li=line.match(/^\s*[-•]\s+(.*)$/);const hd=line.match(/^\s*#{1,3}\s+(.*)$/);
      if(li){if(!inList){out.push('<ul class="book-list">');inList=true}out.push("<li>"+inline(li[1])+"</li>");return}
      if(inList){out.push("</ul>");inList=false}
      if(m){const on=m[1]==="☑";out.push('<label class="book-check'+(on?" on":"")+'" data-ck="'+(ck++)+'"><span class="book-box">'+(on?"✓":"")+"</span><span>"+inline(m[2])+"</span></label>");return}
      if(hd){out.push('<b class="book-h">'+inline(hd[1])+"</b>");return}
      out.push(inline(line)+"<br>")});
    if(inList)out.push("</ul>");return out.join("").replace(/(<br>)+$/,"")}
  function renderBookPage(){
    let e=activeBookEntries[activeBookIndex];if(!e)return;if(e.locked&&window.MeroLock)e=window.MeroLock.display(e);state.settings=state.settings||{};const pBase=state.settings.bookStyle||{paper:"cream",font:"normal",showMeta:true,showIcons:true,design:"classic"},ownEntry=state.entries.find(x=>x.id===e.id),ownStyle=ownEntry&&ownEntry.pageStyle,p=Object.assign({},pBase,ownStyle||{}),poem=e.type==="poem";
    let meta=bookMetaLine(e.context);if(p.showIcons===false)meta=meta.replace(/[◷▦☾✧✺⌖☼↗]/g,"");
    const paper=p.paper||"cream",font=p.font||"normal",designPick=p.design||"auto",design=designPick==="auto"?(document.body.classList.contains("dark")?(pBase.darkDesign||"classic"):"classic"):designPick,media=(e.openOn&&e.openOn>nptISO())?"":bookMediaMarkup(e.media||[]),ctx=e.context||{};
    const lockedLetter=!!(e.openOn&&e.openOn>nptISO());const title=esc(e.title||"आजको डायरी");let body=lockedLetter?'<div class="letter-locked"><b>🔒 भविष्यमा खुल्ने पत्र</b><span>यो पाना '+esc(npDate(e.openOn))+' मा खुल्नेछ।</span></div>':(poem?poemBody(e.content||""):formatBody(e.content||""));
    if(!lockedLetter&&!poem){const st=[e.energy?"ऊर्जा "+nepaliNumber(e.energy)+"/५":"",e.stress?"तनाव "+nepaliNumber(e.stress)+"/५":"",e.sleep!=null&&e.sleep!==""?"निद्रा "+nepaliNumber(e.sleep)+" घण्टा":""].filter(Boolean);if(st.length||e.gratitude?.length)body+='<div class="book-extra">'+(st.length?'<div class="book-state">'+st.map(x=>'<span>'+esc(x)+'</span>').join("")+'</div>':"")+(e.gratitude?.length?'<div class="book-grat"><b>कृतज्ञता</b><ol>'+e.gratitude.map(g=>'<li>'+esc(g)+'</li>').join("")+'</ol></div>':"")+'</div>'}
    const n=x=>x==null||x===""?"":nepaliNumber(x), val=(label,value)=>value!=null&&value!==""?label+" "+value:"";
    const top1=[val("समय",ctx.nepalTime),ctx.bsDate,ctx.adDate,ctx.weekday,ctx.weekNumber!=null?weekLabel(n(ctx.weekNumber)):""].filter(Boolean).join(" · ");
    const top2=[val("तिथि",ctx.tithi),ctx.paksha,val("नक्षत्र",ctx.nakshatra),ctx.nakshatraPada,val("योग",ctx.yoga),val("करण",ctx.karana),val("चन्द्र राशि",ctx.moonRashi),val("सूर्य राशि",ctx.sunRashi),ctx.lunarMonth,val("अयन",ctx.ayana)].filter(Boolean).join(" · ");
    const top3=[val("घडी/पला",ctx.ghadiPala)].filter(Boolean).join(" · ");
    const planets=(ctx.planets||[]).map(g=>[g.name,g.rashi,g.degreeText,g.retrograde?"वक्री":"मार्गी"].filter(Boolean).join(" · ")).filter(Boolean).join(" / ");
    const topMeta='<div class="book-top-meta">'+[top1,top2,top3].filter(Boolean).map(x=>'<div>'+esc(x)+'</div>').join("")+'</div>';
    const weatherItems=[val("तापक्रम",ctx.weatherTemp),ctx.weatherCondition,val("महसुस हुने",ctx.apparentTemperature!=null?n(ctx.apparentTemperature)+"°C":""),ctx.tempMin!=null&&ctx.tempMax!=null?"न्यूनतम/अधिकतम "+n(Math.round(ctx.tempMin))+"°/"+n(Math.round(ctx.tempMax))+"°":"",val("आर्द्रता",ctx.humidity!=null?n(ctx.humidity)+"%":""),ctx.windKmh!=null?"हावा "+n(ctx.windKmh)+" km/h"+(ctx.windDirection!=null?" "+n(Math.round(ctx.windDirection))+"°":""):"",val("झोक्का",ctx.windGustKmh!=null?n(ctx.windGustKmh)+" km/h":""),[ctx.precipitation!=null?n(ctx.precipitation)+" mm":"",ctx.rainProbability!=null?"वर्षा सम्भावना "+n(Math.round(ctx.rainProbability))+"%":""].filter(Boolean).join(" · "),val("बादल",ctx.cloudCover!=null?n(ctx.cloudCover)+"%":""),val("चाप",ctx.pressureHpa!=null?n(Math.round(ctx.pressureHpa))+" hPa":""),val("शीतबिन्दु",ctx.dewPointC!=null?n(Math.round(ctx.dewPointC))+"°":""),val("दृश्यता",ctx.visibilityM!=null?n((ctx.visibilityM/1000).toFixed(1))+" km":""),val("US AQI",ctx.usAqi!=null?n(Math.round(ctx.usAqi))+" ("+aqiCategory(ctx.usAqi)+")":""),val("PM2.5",ctx.pm25!=null?n(Number(ctx.pm25).toFixed(1))+" µg/m³":""),val("UV",ctx.uvIndex!=null?n(Number(ctx.uvIndex).toFixed(1)):"")].filter(Boolean);
    const gpsItems=[ctx.place,ctx.latitude!=null&&ctx.longitude!=null?n(Number(ctx.latitude).toFixed(6))+"°"+(ctx.latitude>=0?"N":"S")+", "+n(Number(ctx.longitude).toFixed(6))+"°"+(ctx.longitude>=0?"E":"W"):"",ctx.altitudeM!=null?n(Math.round(ctx.altitudeM))+" m": "",ctx.accuracyM!=null?"GPS ±"+n(Math.round(ctx.accuracyM))+" m":"",ctx.timezone].filter(Boolean);
    const dotJoin=a=>a.map(x=>esc(x)).join(' <span class="book-inline-dot">•</span> ');
    const nepaliSolarTime=value=>{if(!value)return "";const raw=String(value),match=raw.match(/(?:T|^)(\d{1,2}):(\d{2})/);if(!match)return raw;const h=Number(match[1]),m=match[2],h12=h%12||12;return periodWord(h)+" "+nepaliNumber(h12)+":"+nepaliNumber(m)};
    const seasonName=ctx.season?String(ctx.season).replace(/^ऋतु\s*[·:：]?\s*/,"").trim():"";
    const sunriseSunsetSeason=[ctx.sunrise?"सूर्योदय "+nepaliSolarTime(ctx.sunrise):"",ctx.sunset?"सूर्यास्त "+nepaliSolarTime(ctx.sunset):"",seasonName?"ऋतु "+seasonName:""].filter(Boolean);
    const weatherHeadline=[ctx.weatherTemp?"तापक्रम "+ctx.weatherTemp:"",ctx.weatherCondition||""].filter(Boolean);
    const placeWeather=[ctx.place?'<b>स्थान तथा GPS</b> '+esc(ctx.place):"",weatherHeadline.length?'<b>मौसम तथा वातावरण</b> '+dotJoin(weatherHeadline):""].filter(Boolean);
    const detailFooter=sunriseSunsetSeason.length?'<div class="book-footer-row book-sun-season">'+dotJoin(sunriseSunsetSeason)+'</div>':"";
    const navagrahaFooter=planets?'<div class="book-footer-row book-navagraha"><b>नवग्रह</b> '+esc(planets)+'</div>':"";
    const placeWeatherLine=placeWeather.length?'<div class="book-footer-row book-place-weather">'+placeWeather.join(' <span class="book-inline-dot">•</span> ')+'</div>':"";
    const darkFooter='<div class="book-footer-rule"></div><div class="book-dark-footer">'+detailFooter+navagrahaFooter+placeWeatherLine+'</div>';
    const dark=design==="dark";
    $("#postViewContent").innerHTML=
      '<div class="book-stage"><article class="book-page paper-'+esc(paper)+' font-'+esc(font)+' book-style-'+esc(design)+" book-colors-custom"+(designPick==="auto"?" book-auto":"")+(poem?" book-poem":"")+'" id="activeBookPage">'+
      '<button type="button" class="day-dot" id="dayDot" aria-label="दिनपत्र: यस दिनको पूरा विवरण" title="दिनपत्र"></button><div class="book-binding"></div><div class="book-head"><span><b>KABIJWE</b> · व्यक्तिगत डायरी</span><span>~ बिक्रमादित्य</span></div>'+
      (p.showMeta!==false&&!poem?bookSimpleTop(ctx):"")+
      '<div class="book-rule"></div>'+
      '<h1 class="book-title">'+title+'</h1><div class="book-content">'+body+'</div><div class="book-media">'+media+'</div>'+
      (p.showMeta!==false&&!poem?bookSimpleFooter(ctx):'')+
      '<div class="book-page-number">'+(activeBookIndex+1)+' / '+activeBookEntries.length+'</div></article></div>'+
      '<div class="book-navigation"><button class="btn secondary" id="bookPrev" '+(activeBookIndex===0?"disabled":"")+ '>‹ अघिल्लो पाना</button><span>'+(activeBookIndex+1)+' / '+activeBookEntries.length+'</span><button class="btn secondary" id="bookNext" '+(activeBookIndex===activeBookEntries.length-1?"disabled":"")+ '>अर्को पाना ›</button></div>'+
      '<div class="book-actions"><button class="btn secondary" id="bookEdit">✎ सम्पादन</button><button class="btn secondary" id="bookShare">↗ साझा</button><button class="btn secondary" id="bookCustomize">Aa पाना सजाउनुहोस्</button><div class="book-zoom-controls" role="group" aria-label="पाना ठूलो/सानो"><button type="button" id="bookZoomOut" aria-label="सानो गर्नुहोस्">−</button><span id="bookZoomValue">१००%</span><button type="button" id="bookZoomIn" aria-label="ठूलो गर्नुहोस्">+</button><button type="button" id="bookZoomReset" aria-label="पहिलेकै आकार">१:१</button></div></div>'+
      '<details class="book-customize" id="bookCustomizePanel"><summary>Letterhead अनुकूलन</summary><label class="book-check book-own"><input id="bookOwnStyle" type="checkbox" '+(ownStyle?"checked":"")+'> यो पानामा मात्र लागू गर्ने</label><label>पानाको रङ<select id="bookPaper"><option value="cream" '+(paper==="cream"?"selected":"")+ '>पुरानो डायरी क्रिम</option><option value="white" '+(paper==="white"?"selected":"")+ '>सफा सेतो</option><option value="blue" '+(paper==="blue"?"selected":"")+ '>हल्का निलो</option><option value="rose" '+(paper==="rose"?"selected":"")+ '>हल्का गुलाबी</option></select></label>'+
      '<label>डायरी डिजाइन<select id="bookDesign"><option value="auto" '+(designPick==="auto"?"selected":"")+ '>थिमअनुसार (सेतो/कालो आफैँ)</option><option value="classic" '+(designPick==="classic"?"selected":"")+ '>क्लासिक Letterpad</option><option value="dark" '+(designPick==="dark"?"selected":"")+ '>Minimalist Dark Letterpad</option></select></label><label>अक्षर आकार<select id="bookFont"><option value="small" '+(font==="small"?"selected":"")+ '>सानो</option><option value="normal" '+(font==="normal"?"selected":"")+ '>सामान्य</option><option value="large" '+(font==="large"?"selected":"")+ '>ठूलो</option></select></label>'+
      '<label class="book-check"><input id="bookShowMeta" type="checkbox" '+(p.showMeta!==false?"checked":"")+ '> समयको विवरण देखाउने</label><label class="book-check"><input id="bookShowIcons" type="checkbox" '+(p.showIcons!==false?"checked":"")+ '> विवरणसँग आइकन देखाउने</label></details>';
    $("#bookPrev").onclick=()=>changeBookPage(-1);$("#bookNext").onclick=()=>changeBookPage(1);
    $("#bookEdit").onclick=()=>{const item=e;$("#postViewDialog").close();openEditor(item)};
    $("#bookCustomize").onclick=()=>{const d=$("#bookCustomizePanel");d.open=!d.open};
    const save=()=>{const v={paper:$("#bookPaper").value,font:$("#bookFont").value,design:$("#bookDesign").value,showMeta:$("#bookShowMeta").checked,showIcons:$("#bookShowIcons").checked,darkDesign:pBase.darkDesign};if($("#bookOwnStyle").checked){if(ownEntry)ownEntry.pageStyle=v}else{if(ownEntry)delete ownEntry.pageStyle;state.settings.bookStyle=v}persist();renderBookPage();const d=$("#bookCustomizePanel");if(d)d.open=true};
    ["bookPaper","bookFont","bookDesign","bookShowMeta","bookShowIcons","bookOwnStyle"].forEach(id=>$("#"+id).addEventListener("change",save));
    $("#bookShare").onclick=()=>window.MeroWriting?window.MeroWriting.share(e):toast("साझा गर्न सकिएन।");
    const page=$("#activeBookPage");$("#postViewDialog .post-view-shell").scrollTop=0;attachBookGesture(page);attachBookZoom(page,e);hydrateMedia(page);const dd=$("#dayDot");if(dd)dd.onclick=ev=>{ev.stopPropagation();openDaySheet(e)};const viewItems=[...page.querySelectorAll(".book-photos img,.book-video-wrap video")];viewItems.forEach((el,i)=>{const target=el.closest(".book-video-wrap")||el;target.addEventListener("click",ev=>{if(Date.now()-Number(page.dataset.dragAt||0)<450)return;ev.preventDefault();openBookMedia(page,i)});if(el.tagName==="VIDEO")el.addEventListener("loadedmetadata",()=>{try{el.currentTime=0.1}catch{}},{once:true})});
  }
  // हरेक पानाको आफ्नै zoom (+/−/१:१ बटन, दुई औँलाले pinch, दुई पटक थिच्दा): CSS zoom ले लेआउट आफैँ मिलाउँछ, पाना पल्टाउने transform सँग नजुध्ने
  function attachBookZoom(page,e){
    state.settings.bookZoom=state.settings.bookZoom||{};
    const np=v=>String(v).replace(/\d/g,d=>"०१२३४५६७८९"[d]);
    let zoom=Object.prototype.hasOwnProperty.call(state.settings.bookZoom,e.id)?Number(state.settings.bookZoom[e.id])||1:1;
    const set=(v,save=true)=>{zoom=Math.max(1,Math.min(2.5,Math.round(v*100)/100));page.style.zoom=zoom===1?"":String(zoom);page.dataset.zoom=String(zoom);const lab=$("#bookZoomValue");if(lab)lab.textContent=np(Math.round(zoom*100))+"%";if(save){if(zoom===1)delete state.settings.bookZoom[e.id];else state.settings.bookZoom[e.id]=zoom;persist()}};
    set(zoom,false);
    const bo=$("#bookZoomOut"),bi=$("#bookZoomIn"),br=$("#bookZoomReset");if(bo)bo.onclick=()=>set(zoom-.25);if(bi)bi.onclick=()=>set(zoom+.25);if(br)br.onclick=()=>set(1);
    let p0=0,z0=1,pinch=false,lastTap=0,lx=0,ly=0;const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
    page.addEventListener("touchstart",ev=>{if(ev.touches.length===2){pinch=true;p0=dist(ev.touches);z0=zoom}},{passive:true});
    page.addEventListener("touchmove",ev=>{if(pinch&&ev.touches.length===2){ev.preventDefault();set(z0*dist(ev.touches)/Math.max(1,p0),false)}},{passive:false});
    page.addEventListener("touchend",ev=>{if(pinch){if(ev.touches.length<2){pinch=false;set(zoom)}return}if(ev.target.closest("audio,video,input,button,a,summary,label,img"))return;const t=ev.changedTouches[0],now=Date.now();if(now-lastTap<320&&Math.abs(t.clientX-lx)<28&&Math.abs(t.clientY-ly)<28){set(zoom>1?1:1.5);lastTap=0;return}lastTap=now;lx=t.clientX;ly=t.clientY},{passive:true});
    page.addEventListener("dblclick",ev=>{if(ev.target.closest("audio,video,input,button,a,img"))return;set(zoom>1?1:1.5)});
  }
  let bookTurnBusy=false;
  // Turn the page with a curl-like animation. fromDrag = the page is already partly lifted by the finger.
  function changeBookPage(n,fromDrag){const next=activeBookIndex+n;const page=$("#activeBookPage");if(bookTurnBusy||next<0||next>=activeBookEntries.length){if(page)bookSpringBack(page);return}bookTurnBusy=true;if(!page){activeBookIndex=next;renderBookPage();bookTurnBusy=false;return}page.classList.remove("book-dragging");page.style.transition="transform .34s cubic-bezier(.3,.6,.2,1), box-shadow .34s";page.style.transformOrigin=n>0?"left center":"right center";page.style.transform=n>0?"rotateY(-100deg)":"rotateY(100deg)";setTimeout(()=>{activeBookIndex=next;renderBookPage();const np=$("#activeBookPage");if(np){np.classList.add(n>0?"book-arrive-next":"book-arrive-prev");setTimeout(()=>np.classList.remove("book-arrive-next","book-arrive-prev"),360)}bookTurnBusy=false},fromDrag?300:340)}
  function bookSpringBack(page){page.classList.remove("book-dragging");page.style.transition="transform .28s cubic-bezier(.3,.7,.3,1.2), box-shadow .28s";page.style.transform="";page.style.setProperty("--curl",0);setTimeout(()=>{page.style.transition="";page.style.transformOrigin=""},300)}
  // Deliberate slide only: a mostly-horizontal drag with one finger, not starting on media controls or links.
  // The page follows the finger; it turns only past 38% of its width or on a quick flick, otherwise it springs back.
  function attachBookGesture(page){
    let st=null;const NO_DRAG="audio,input,textarea,select,button,a,summary,label,[contenteditable]";
    page.addEventListener("touchstart",ev=>{if(bookTurnBusy||ev.touches.length!==1||ev.target.closest(NO_DRAG)||Number(page.dataset.zoom||1)>1){st=null;return}const t=ev.touches[0];st={x:t.clientX,y:t.clientY,t:Date.now(),mode:"wait",dx:0,w:page.getBoundingClientRect().width||320}},{passive:true});
    page.addEventListener("touchmove",ev=>{if(!st)return;if(ev.touches.length!==1){if(st.mode==="drag")bookSpringBack(page);st=null;return}const t=ev.touches[0],dx=t.clientX-st.x,dy=t.clientY-st.y;
      if(st.mode==="wait"){if(Math.abs(dy)>10&&Math.abs(dy)>=Math.abs(dx)){st=null;return}if(Math.abs(dx)>14&&Math.abs(dx)>Math.abs(dy)*1.6){st.mode="drag";st.dir=dx<0?1:-1;page.classList.add("book-dragging");page.dataset.dragAt=String(Date.now());page.style.transition="none";page.style.transformOrigin=st.dir>0?"left center":"right center"}else return}
      ev.preventDefault();const canTurn=activeBookIndex+st.dir>=0&&activeBookIndex+st.dir<activeBookEntries.length;let p=Math.min(1,Math.abs(dx)/st.w);if(!canTurn)p=Math.min(.08,p*.25);if((st.dir>0&&dx>0)||(st.dir<0&&dx<0))p=0;st.dx=dx;st.p=p;
      page.style.transform="rotateY("+(st.dir>0?-1:1)*p*92+"deg)";page.style.setProperty("--curl",p.toFixed(3))},{passive:false});
    const end=()=>{if(!st)return;const s=st;st=null;if(s.mode!=="drag")return;const v=Math.abs(s.dx)/Math.max(1,Date.now()-s.t);const canTurn=activeBookIndex+s.dir>=0&&activeBookIndex+s.dir<activeBookEntries.length;if(canTurn&&((s.p||0)>.38||(v>.45&&Math.abs(s.dx)>90)))changeBookPage(s.dir,true);else bookSpringBack(page)};
    page.addEventListener("touchend",end,{passive:true});page.addEventListener("touchcancel",()=>{if(st&&st.mode==="drag")bookSpringBack(page);st=null},{passive:true});
  }
  function bookMediaMarkup(media=[]){const imgs=media.filter(m=>m.type?.startsWith("image/")),vids=media.filter(m=>m.type?.startsWith("video/")),auds=media.filter(m=>m.type?.startsWith("audio/"));let h="";
    if(imgs.length)h+='<div class="book-photos n'+Math.min(imgs.length,4)+'">'+imgs.map((m,i)=>'<img '+mediaSrcAttr(m)+' alt="'+esc(m.name||"डायरी तस्बिर")+'" loading="lazy"'+(i>3?' hidden':'')+'>').join("")+(imgs.length>4?'<span class="book-photos-more">+'+nepaliNumber(imgs.length-4)+'</span>':'')+'</div>';
    h+=vids.map(m=>'<div class="book-video-wrap"><video class="book-video" muted playsinline preload="metadata" '+mediaSrcAttr(m)+'></video><span class="book-play" aria-hidden="true"></span></div>').join("");
    const caps=imgs.filter(m=>m.caption);if(caps.length)h+='<div class="book-captions">'+caps.map(m=>'<span>'+esc(m.caption)+'</span>').join("")+'</div>';
    h+=auds.map(m=>'<div class="book-audio"><span class="book-audio-icon" aria-hidden="true">♫</span><audio controls preload="metadata" '+mediaSrcAttr(m)+'></audio></div>').join("");return h}
  function openBookMedia(page,start){const items=[...page.querySelectorAll(".book-photos img,.book-video-wrap video")].map(el=>({video:el.tagName==="VIDEO",src:el.currentSrc||el.src})).filter(x=>x.src);if(!items.length)return;let i=Math.min(start,items.length-1);
    const box=document.createElement("div");box.className="book-lightbox";box.setAttribute("role","dialog");box.setAttribute("aria-label","मिडिया");box.innerHTML='<div class="book-lightbox-stage"></div><button type="button" class="book-lightbox-close" aria-label="बन्द">×</button><button type="button" class="book-lightbox-nav prev" aria-label="अघिल्लो">‹</button><button type="button" class="book-lightbox-nav next" aria-label="अर्को">›</button><span class="book-lightbox-count"></span>';
    const stage=box.querySelector(".book-lightbox-stage"),cnt=box.querySelector(".book-lightbox-count");
    const show=()=>{stage.querySelectorAll("video").forEach(v=>v.pause());const it=items[i];stage.innerHTML=it.video?'<video controls autoplay playsinline src="'+it.src+'"></video>':'<img alt="" src="'+it.src+'">';cnt.textContent=items.length>1?nepaliNumber(i+1)+" / "+nepaliNumber(items.length):"";box.querySelectorAll(".book-lightbox-nav").forEach(b=>b.hidden=items.length<2)};
    const go=d=>{i=(i+d+items.length)%items.length;show()};show();
    let sx=0,sy=0;stage.addEventListener("touchstart",e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});stage.addEventListener("touchend",e=>{const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.5&&items.length>1)go(dx<0?1:-1)},{passive:true});
    box.querySelector(".prev").onclick=()=>go(-1);box.querySelector(".next").onclick=()=>go(1);
    const close=openOverlay(box);box.querySelector(".book-lightbox-close").onclick=()=>close();box.addEventListener("click",e=>{if(e.target===box||e.target===stage)close()})}
  function openPostView(entry){if(!entry)return;activeBookEntries=state.entries.filter(x=>entry.tripNote?x.tripId===entry.tripId:!x.tripNote).sort((a,b)=>a.date.localeCompare(b.date)||a.created-b.created);activeBookIndex=Math.max(0,activeBookEntries.findIndex(x=>x.id===entry.id));renderBookPage();$("#postViewDialog").showModal()}
  $("#bookClose").onclick=()=>$("#postViewDialog").close();
  function privacyHelpText(value){return ({private:"निजी: तपाईं मात्र। यो उपकरणको स्थानीय डाटामा सुरक्षित हुन्छ।",selected:"छानिएका साथी: रोजिएका व्यक्तिका लागि। साथी छनोट/सेयर सुविधा जोडिएपछि मात्र वास्तविक पहुँच खुल्नेछ।",friends:"साथीहरू: तपाईंका साथीहरूका लागि। हाल यो स्थानीय गोपनीयता लेबल मात्र हो।",public:"सार्वजनिक: सबैका लागि। अनलाइन प्रकाशन वा सेयर गर्न छुट्टै सुविधा आवश्यक हुन्छ।"})[value]||"ड्राफ्ट पोस्ट हाल स्थानीय रूपमा सुरक्षित हुन्छ।"}
  $("#entryVisibility").addEventListener("change",e=>{$("#privacyHelp").textContent=privacyHelpText(e.target.value)});
  function visibilityLabel(value){return ({private:"🔒 निजी",selected:"◉ छानिएका साथी",friends:"♧ साथीहरू",public:"◎ सार्वजनिक",draft:"ड्राफ्ट · पुरानो"})[value]||"🔒 निजी"}
  function updateDiaryPagesCount(){const el=$("#diaryPagesCount");if(el){const n=state.entries.filter(e=>!e.tripNote).length;el.textContent=nepaliNumber(n)+" "+(n===1?"पाना":"पाना");}}
  function renderDiary(){const q=$("#diarySearch").value.toLowerCase(),f=$("#diaryFilter").value;const W=window.MeroWriting,cat=W?W.activeCat:"all";let arr=state.entries.filter(e=>!e.tripNote&&(f==="all"||e.visibility===f)&&(cat==="all"||!W||W.catOf(e)===cat)&&[e.title,e.content,e.tags,e.context?.tithi,e.context?.bsDate,e.context?.place].join(" ").toLowerCase().includes(q)).sort((x,y)=>y.updated-x.updated);$("#diaryList").innerHTML=arr.length?arr.map(e=>{const ctxLine=formatContextLine(e.context),count=e.media?.length||0,icons=(e.media||[]).map(m=>m.type?.startsWith("image/")?"▧ फोटो":m.type?.startsWith("video/")?"▷ भिडियो":m.type?.startsWith("audio/")?"♫ आवाज":"फाइल").join(" · ");return `<article class="entry-row post-tap-row" data-entry-open="${e.id}" tabindex="0" role="button"><div><div class="entry-meta"><span>▤ ${dateText(e.date)}</span><span>◷ ${esc(e.context?.nepalTime||"")}</span><span>${visibilityLabel(e.visibility)}</span>${window.MeroWriting?`<span class="entry-cat">${esc(window.MeroWriting.catLabel(e))}</span>`:""}<span>${icons||"✎ टेक्स्ट"}</span></div>${ctxLine?`<div class="entry-context">${esc(ctxLine)}</div>`:""}<h3>${esc(e.title||"शीर्षकविहीन पोस्ट")}</h3><p>${e.openOn&&e.openOn>nptISO()?"🔒 "+esc(npDate(e.openOn))+" मा खुल्ने पत्र":esc(e.content.slice(0,150))}</p></div><span class="tap-hint">Letterhead मा हेर्नुहोस् ↗</span></article>`}).join(""):`<div class="empty-state">यहाँ अझै कुनै पोस्ट छैन। नयाँ पोस्ट सुरु गर्नुहोस्।</div>`;$$("#diaryList [data-entry-open]").forEach(card=>{const open=()=>openPostView(state.entries.find(e=>e.id===card.dataset.entryOpen));card.onclick=open;card.onkeydown=ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();open()}}})}
  updateDiaryPagesCount();
  $("#diaryPagesCard").addEventListener("click",()=>showPage("poetry"));
  $("#diarySearch").oninput=renderDiary;$("#diaryFilter").onchange=renderDiary;
  function renderPoetry(){const arr=state.entries.filter(e=>e.type==="poem").sort((a,b)=>b.updated-a.updated);$("#poetryList").innerHTML=arr.length?arr.map(e=>{const ctx=formatContextLine(e.context);return `<article class="poem-card post-tap-card" data-entry-open="${e.id}" tabindex="0" role="button"><div class="entry-meta">${dateText(e.date)} · ${e.visibility==="private"?"निजी":e.visibility==="public"?"प्रकाशनका लागि":"ड्राफ्ट"}</div>${ctx?`<div class="entry-context">${esc(ctx)}</div>`:""}<h3>${esc(e.title||"शीर्षकविहीन सिर्जना")}</h3><p class="poem-preview">${esc(e.content.slice(0,280))}</p><small class="tap-hint">Letterhead · खोल्न ट्याप गर्नुहोस्</small></article>`}).join(""):`<div class="empty-state">तपाईंका कविता र लेखहरू यहाँ सङ्ग्रहित हुनेछन्।</div>`;$$("#poetryList [data-entry-open]").forEach(card=>{const open=()=>openPostView(state.entries.find(e=>e.id===card.dataset.entryOpen));card.onclick=open;card.onkeydown=ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();open()}}})}
  function renderCalendarDetails(){
    const copyGrid=(sourceId,targetId)=>{
      const source=sourceId==="panchangPanel"?$("#panchangPanel .panchang-grid"):$("#"+sourceId),target=$("#"+targetId);
      if(!source||!target)return;
      const cards=Array.from(source.children).map(node=>{
        const clone=node.cloneNode(true);
        if(clone.removeAttribute)clone.removeAttribute("id");
        clone.querySelectorAll?.("[id]").forEach(el=>el.removeAttribute("id"));
        return clone;
      });
      target.replaceChildren(...cards);
    };
    copyGrid("panchangPanel","calendarPanchangGrid");
    copyGrid("weatherExtra","calendarWeatherGrid");
    const meta=$("#calendarDetailsMeta");
    if(meta){
      const date=$("#timeBsDate")?.textContent?.trim()||"आज";
      const place=$("#placeName")?.textContent?.trim()||"स्थान उपलब्ध छैन";
      const updated=$("#weatherUpdated")?.textContent?.trim()||"मौसम विवरण पर्खँदै";
      meta.textContent=date+" · "+place+" · "+updated;
    }
  }
  function renderCalendar(){if(window.MeroPatro){try{MeroPatro.render(state.events)}catch(err){console.warn("patro",err)}}else{const y=selectedCalendar.getFullYear(),m=selectedCalendar.getMonth(),first=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate();$("#calendarMonth").textContent=selectedCalendar.toLocaleDateString("ne-NP",{month:"long",year:"numeric"});$("#calendarAd").textContent=selectedCalendar.toLocaleDateString("en-US",{month:"long",year:"numeric"});let html="";for(let i=0;i<first;i++)html+="<button disabled></button>";for(let d=1;d<=days;d++){const iso=`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`,isToday=iso===nptISO(),has=state.events.some(e=>e.date===iso);html+=`<button class="${isToday?"today":""} ${has?"has-event":""}" data-date="${iso}">${d}</button>`}$("#calendarDays").innerHTML=html;$$("[data-date]").forEach(b=>b.onclick=()=>{const date=b.dataset.date;const events=state.events.filter(e=>e.date===date);toast(events.length?events.map(e=>e.title).join(" · "):dateText(date))});}$("#eventList").innerHTML=state.events.length?state.events.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(e=>`<div class="entry-row"><div><div class="entry-meta">${dateText(e.date)}</div><h3>${esc(e.title)}</h3><p>${esc(e.note||"")}</p></div><button class="small-btn" data-remove-event="${e.id}">हटाउनुहोस्</button></div>`).join(""):`<div class="empty-state">आफ्ना विशेष दिनहरू यहाँ थप्नुहोस्।</div>`;$$("[data-remove-event]").forEach(b=>b.onclick=()=>{state.events=state.events.filter(e=>e.id!==b.dataset.removeEvent);persist();renderCalendar()})}
  if($("#prevMonth"))$("#prevMonth").onclick=()=>{selectedCalendar.setMonth(selectedCalendar.getMonth()-1);renderCalendar()};if($("#nextMonth"))$("#nextMonth").onclick=()=>{selectedCalendar.setMonth(selectedCalendar.getMonth()+1);renderCalendar()};
  $("#addEvent").onclick=()=>{$("#eventForm").reset();$("#eventDialog").showModal()};$("#eventForm").onsubmit=e=>{e.preventDefault();state.events.push({id:uid(),title:$("#eventTitle").value,date:$("#eventDate").value,note:$("#eventNote").value});persist();$("#eventDialog").close();renderCalendar();toast("विशेष दिन सुरक्षित भयो।")};
  function renderMemories(){$("#memoryList").innerHTML=state.memories.length?state.memories.slice().reverse().map(m=>`<article class="memory-card">${m.image?`<img src="${m.image}" alt="">`:""}<div class="entry-meta">${dateText(m.date)} ${m.place?"· "+esc(m.place):""}</div><h3>${esc(m.title)}</h3><p>${esc(m.text||"")}</p></article>`).join(""):`<div class="empty-state">तपाईंका तस्बिर र यात्राका सम्झनाहरू यहाँ बस्नेछन्।</div>`}
  $("#addMemory").onclick=()=>{$("#memoryForm").reset();memoryImage=null;selectedLocation=null;$("#locationStatus").textContent="";$("#memoryDialog").showModal()};
  $("#memoryPhoto").onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.size>2*1024*1024){toast("कृपया २ MB भन्दा सानो तस्बिर छान्नुहोस्।");e.target.value="";return}const r=new FileReader();r.onload=()=>memoryImage=r.result;r.readAsDataURL(f)};
  $("#captureLocation").onclick=()=>{if(!navigator.geolocation){toast("यो उपकरणमा स्थान सेवा उपलब्ध छैन।");return}$("#locationStatus").textContent="अनुमति पर्खँदै...";navigator.geolocation.getCurrentPosition(p=>{selectedLocation={lat:p.coords.latitude,lon:p.coords.longitude};$("#locationStatus").textContent="स्थान सुरक्षित: "+p.coords.latitude.toFixed(3)+", "+p.coords.longitude.toFixed(3)},()=>{$("#locationStatus").textContent="स्थान अनुमति प्राप्त भएन।"},{enableHighAccuracy:true,timeout:10000})};
  $("#memoryForm").onsubmit=e=>{e.preventDefault();state.memories.push({id:uid(),title:$("#memoryTitle").value,text:$("#memoryText").value,date:nptISO(),image:memoryImage,place:selectedLocation?`${selectedLocation.lat.toFixed(5)}, ${selectedLocation.lon.toFixed(5)}`:""});persist();$("#memoryDialog").close();renderMemories();toast("सम्झना सुरक्षित भयो।")};
  function updateLetter(){const title=$("#lpTitle").value||"कविताको शीर्षक";$("#previewTitle").textContent=title;$("#previewBody").textContent=$("#lpBody").value||"तपाईंका शब्दहरू यहाँ देखिनेछन्...";$("#previewSign").textContent=$("#lpSignature").value;$("#letterPreview").style.color=$("#lpColor").value;$("#letterPreview").style.background=$("#lpPaper").value;$("#letterPreview").className="letter-preview "+$("#lpSize").value;const ctxLine=formatContextLine(getContextSnapshot());let meta=$("#letterContextMeta");if(!meta){meta=document.createElement("div");meta.id="letterContextMeta";meta.className="letter-context-meta";const preview=$("#letterPreview");if(preview)preview.insertBefore(meta,preview.firstChild);}meta.innerHTML=contextStampHTML(getContextSnapshot());}
  ["lpTitle","lpBody","lpSignature","lpColor","lpPaper","lpSize"].forEach(id=>$("#"+id).addEventListener("input",updateLetter));
  $("#lpImage").onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.size>3*1024*1024){toast("तस्बिर ३ MB भन्दा सानो हुनुपर्छ।");return}const r=new FileReader();r.onload=()=>{letterImage=r.result;$("#lpArt").innerHTML=`<img src="${letterImage}" alt="Letterpad artwork">`};r.readAsDataURL(f)};
  $("#printLetter").onclick=()=>{updateLetter();document.body.classList.add("print-letter");window.print();setTimeout(()=>document.body.classList.remove("print-letter"),500)};
  $("#saveTemplate").onclick=()=>{const ctx=getContextSnapshot();state.templates.push({id:uid(),name:$("#lpTitle").value||"मेरो ढाँचा",title:$("#lpTitle").value,body:$("#lpBody").value,signature:$("#lpSignature").value,color:$("#lpColor").value,paper:$("#lpPaper").value,size:$("#lpSize").value,image:letterImage,context:ctx,created:Date.now()});persist();renderTemplates();toast("ढाँचा सुरक्षित भयो · मिति/तिथि समावेश।")};
  let historyMap=null,historyLayer=null;
  function renderLocationMap(rows){
    const el=$("#locationMap");if(!el)return;
    const points=rows.filter(x=>Number.isFinite(x.latitude)&&Number.isFinite(x.longitude));
    if(!window.L){el.innerHTML='<p class="muted small">नक्सा लोड हुन इन्टरनेट चाहिन्छ। '+points.map(p=>'<a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat='+p.latitude+'&mlon='+p.longitude+'#map=16/'+p.latitude+'/'+p.longitude+'">स्थान नक्सामा खोल्नुहोस् ↗</a>').join(" · ")+'</p>';return}
    if(!historyMap){historyMap=L.map(el).setView(points.length?[points[0].latitude,points[0].longitude]:[28.3,84.0],points.length?10:7);L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(historyMap);historyLayer=L.featureGroup().addTo(historyMap)}
    historyLayer.clearLayers();
    points.forEach((p,i)=>{const title=esc(p.place||"स्थान रेकर्ड"),when=esc(p.context?.nepalTime||new Date(p.timestamp).toLocaleString("ne-NP",{timeZone:"Asia/Kathmandu",hour12:false})),date=esc(p.context?.bsDate||""),coord=p.latitude.toFixed(6)+", "+p.longitude.toFixed(6),details=p.context?contextDetailsHTML(p.context):"";
      const marker=L.marker([p.latitude,p.longitude]).addTo(historyLayer);marker.bindPopup('<b>Landmark '+(i+1)+' · '+title+'</b><br>'+when+'<br>'+date+'<br>'+coord+'<br><details><summary>सबै विवरण</summary>'+details+'</details>');
    });
    if(points.length){historyMap.fitBounds(historyLayer.getBounds().pad(.18));setTimeout(()=>historyMap.invalidateSize(),120)}
  }
  function renderLocationHistory(){
    if(window.MeroRecords&&window.MeroApp){try{return window.MeroRecords.render()}catch(err){console.warn("records render",err)}}
    const list=$("#locationHistoryList");if(!list)return;
    const all=(state.locationHistory||[]).filter(h=>h.source==="gps");
    const rows=all.filter(h=>Number.isFinite(h.latitude)&&Number.isFinite(h.longitude)).slice().sort((a,b)=>b.timestamp-a.timestamp);
    const count=rows.length,latest=rows[0]||null,first=rows[rows.length-1]||null;
    const stats=$("#locationStats");
    if(stats)stats.innerHTML=[
      ["कुल GPS स्थान",count],
      ["पछिल्लो रेकर्ड",latest?(latest.context?.nepalTime||"सुरक्षित"):"—"],
      ["पहिलो रेकर्ड",first?(first.context?.bsDate||first.context?.adDate||"सुरक्षित"):"—"]
    ].map(([k,v])=>'<article class="location-stat"><small>'+esc(k)+'</small><b>'+esc(v)+'</b></article>').join("");
    const latestBox=$("#locationLatest");
    if(latestBox)latestBox.innerHTML=latest?'<div class="latest-place-head"><div><small>पछिल्लो GPS स्थान</small><h2>'+esc(latest.place||"GPS स्थान")+'</h2><p>'+esc([latest.context?.bsDate,latest.context?.adDate,latest.context?.weekday,latest.context?.nepalTime].filter(Boolean).join(" · "))+'</p></div><span class="gps-live-mark">GPS</span></div><div class="latest-place-grid"><span><small>अक्षांश · देशान्तर</small><b>'+latest.latitude.toFixed(6)+', '+latest.longitude.toFixed(6)+'</b></span><span><small>समुद्री सतहबाट उचाइ</small><b>'+(latest.altitudeM!=null?Math.round(latest.altitudeM)+" मिटर":"GPS ले उपलब्ध गराएन")+'</b></span><span><small>GPS शुद्धता</small><b>'+(latest.accuracyM!=null?"±"+Math.round(latest.accuracyM)+" मिटर":"उपलब्ध भएन")+'</b></span><span><small>तापक्रम · अवस्था</small><b>'+esc([latest.context?.weatherTemp,latest.context?.weatherCondition].filter(Boolean).join(" · ")||"उपलब्ध भएन")+'</b></span><span><small>महसुस हुने तापक्रम</small><b>'+esc(latest.context?.apparentTemperature!=null?latest.context.apparentTemperature+" °C":"उपलब्ध भएन")+'</b></span><span><small>आर्द्रता · हावा</small><b>'+esc([latest.context?.humidity!=null?"आर्द्रता "+latest.context.humidity+"%":"",latest.context?.windKmh!=null?"हावा "+latest.context.windKmh+" km/h":""].filter(Boolean).join(" · ")||"उपलब्ध भएन")+'</b></span></div><details class="history-context-details latest-context-details"><summary>यस GPS स्थानको सम्पूर्ण विवरण हेर्नुहोस्</summary>'+(latest.context?contextDetailsHTML(latest.context):'<p class="muted">विस्तृत विवरण उपलब्ध छैन।</p>')+'</details>':'<div class="empty-state">अहिलेसम्म सफल GPS रेकर्ड छैन। गृहपृष्ठको GPS बटन थिचेपछि स्थान यहाँ सुरक्षित हुनेछ।</div>';
    renderLocationMap(rows);
    list.innerHTML=rows.length?rows.map((h,i)=>{
      const stamp=h.context?.nepalTime||new Date(h.timestamp).toLocaleString("ne-NP",{timeZone:"Asia/Kathmandu",hour12:false,second:"2-digit"});
      const date=h.context?.bsDate||h.context?.adDate||"";
      const details=h.context?contextDetailsHTML(h.context):'<p class="muted">यस पुरानो रेकर्डमा विस्तृत समय-स्न्यापसट उपलब्ध छैन।</p>';
      const weather=[h.context?.weatherTemp,h.context?.weatherCondition,h.context?.humidity!=null?"आर्द्रता "+h.context.humidity+"%":"",h.context?.windKmh!=null?"हावा "+h.context.windKmh+" km/h":""].filter(Boolean).join(" · ");
      return '<article class="location-history-item"><div class="history-index">'+String(count-i).padStart(2,"0")+'</div><div class="history-record-main"><div class="history-record-top"><div><b>'+esc(h.place||"अज्ञात स्थान")+'</b><small>'+esc([stamp,date,h.context?.weekday].filter(Boolean).join(" · "))+'</small></div><span class="history-source">GPS</span></div><div class="history-record-meta"><span>⌖ '+h.latitude.toFixed(6)+', '+h.longitude.toFixed(6)+'</span><span>'+(h.altitudeM!=null?"उचाइ "+Math.round(h.altitudeM)+" m":"उचाइ उपलब्ध भएन")+'</span><span>'+(h.accuracyM!=null?"शुद्धता ±"+Math.round(h.accuracyM)+" m":"शुद्धता उपलब्ध भएन")+'</span></div>'+(weather?'<p class="history-weather">'+esc(weather)+'</p>':"")+'<details class="history-context-details"><summary>समय, पञ्चाङ्ग र मौसमको पूरा विवरण</summary>'+details+'</details></div></article>';
    }).join(""):'<p class="empty-state">GPS बाट स्थान सुरक्षित भएपछि यहाँ तपाईंका पाइलाहरू क्रमबद्ध रूपमा देखिनेछन्।</p>';
  }
  function renderTemplates(){$("#templateList").innerHTML=state.templates.length?state.templates.map(t=>`<button class="template-chip" data-template="${t.id}">${esc(t.name)}</button>`).join(""):`<span class="muted tiny">अहिलेसम्म कुनै ढाँचा सुरक्षित छैन।</span>`;$$("[data-template]").forEach(b=>b.onclick=()=>{const t=state.templates.find(x=>x.id===b.dataset.template);$("#lpTitle").value=t.title;$("#lpBody").value=t.body;$("#lpSignature").value=t.signature;$("#lpColor").value=t.color;$("#lpPaper").value=t.paper;$("#lpSize").value=t.size;letterImage=t.image;$("#lpArt").innerHTML=letterImage?`<img src="${letterImage}" alt="">`:"";updateLetter()})}
  if(!state.settings.brand||state.settings.brand.toLowerCase()==="kabijwe")state.settings.brand="Mero diary";if(!state.settings.signature){let nm="";try{nm=(JSON.parse(localStorage.getItem("mero.auth")||"{}").name||"").trim()}catch{}state.settings.signature="~ "+(nm||"बिक्रमादित्य");}$("#settingBrand").value=state.settings.brand;$("#settingSignature").value=state.settings.signature;$("#settingAccent").value="#e21e1e";$("#settingLightBg").value="#ffffff";$("#settingLightCard").value="#ffffff";$("#settingDarkBg").value="#000000";$("#settingDarkCard").value="#000000";$("#settingTheme").value=state.settings.theme||"dark";$("#settingFontScale").value=state.settings.fontScale||"normal";$("#settingDiaryBg").value=state.settings.diaryBg||"#000000";$("#settingDiaryText").value=state.settings.diaryText||"#ffffff";$("#settingDiaryBold").value=state.settings.diaryBold||"#e53935";document.documentElement.dataset.fontScale=state.settings.fontScale||"normal";
  function syncBrand(){ const brand=state.settings.brand||"Mero diary";const signature=state.settings.signature||"~ बिक्रमादित्य";$("#brandName").textContent=brand;$("#brandSignature").textContent=signature;const identity=signature.replace(/^[~\s]+/,"").trim()||brand.trim();const initial=window.meroInitial?window.meroInitial(identity):(/^[\u0915-\u0939][\u093c\u093e-\u094c\u094d]*/u.exec(identity)?.[0]||"ब");document.querySelectorAll(".lp-brand-name").forEach(n=>n.textContent=brand);document.querySelectorAll(".lp-brand-sig").forEach(n=>n.textContent=signature);$("#brandMark").textContent=initial;const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="#080b10"/><text x="64" y="91" font-size="82" font-weight="700" text-anchor="middle" fill="#ffffff" font-family="Noto Sans Devanagari, sans-serif">${initial}</text></svg>`;const favicon=document.querySelector("link[rel=icon]");if(favicon)favicon.href="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg); }
  window.addEventListener("mero:auth-signup",()=>{setTimeout(()=>{let nm="";try{nm=(JSON.parse(localStorage.getItem("mero.auth")||"{}").name||"").trim()}catch{}if(nm&&(!state.settings.signature||state.settings.signature==="~ बिक्रमादित्य")){state.settings.signature="~ "+nm;const f=document.getElementById("settingSignature");if(f)f.value=state.settings.signature;syncBrand();persist();}},50);});
  function applyPalette(){const root=document.documentElement.style;root.setProperty("--user-light-bg",$("#settingLightBg").value);root.setProperty("--user-light-card",$("#settingLightCard").value);root.setProperty("--user-dark-bg",$("#settingDarkBg").value);root.setProperty("--user-dark-card",$("#settingDarkCard").value);root.setProperty("--accent",$("#settingAccent").value);state.settings.lightBg=$("#settingLightBg").value;state.settings.lightCard=$("#settingLightCard").value;state.settings.darkBg=$("#settingDarkBg").value;state.settings.darkCard=$("#settingDarkCard").value;state.settings.accent=$("#settingAccent").value;syncBrand();persist();}
  $("#saveSettings").onclick=()=>{state.settings.brand=$("#settingBrand").value.trim()||"Mero diary";state.settings.signature=$("#settingSignature").value.trim()||"~ बिक्रमादित्य";syncBrand();persist();toast("पहिचानका सेटिङ सुरक्षित भए।")};
  function applyTheme(){const t=$("#settingTheme").value;document.body.classList.toggle("dark",t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches));state.settings.theme=t;applyPalette();persist();toast("रूप रङ लागू भए।")}
  applyPalette();syncBrand();
  $("#applyFontScale").onclick=()=>{const size=$("#settingFontScale").value;state.settings.fontScale=size;document.documentElement.dataset.fontScale=size;persist();toast("अक्षरको आकार सुरक्षित भयो।")};
  function applyDiaryColors(){const root=document.documentElement.style;const bg=$("#settingDiaryBg").value||"#000000",textColor=$("#settingDiaryText").value||"#ffffff",bold=$("#settingDiaryBold").value||"#e53935";root.setProperty("--diary-page-bg",bg);root.setProperty("--diary-page-text",textColor);root.setProperty("--diary-page-bold",bold);state.settings.diaryBg=bg;state.settings.diaryText=textColor;state.settings.diaryBold=bold;state.settings.diaryColorsEnabled=true;persist();if($("#activeBookPage"))renderBookPage();toast("डायरी पानाको रङ सुरक्षित भयो।")}
  $("#applyDiaryColors").onclick=applyDiaryColors;
  ["settingDiaryBg","settingDiaryText","settingDiaryBold"].forEach(id=>$("#"+id).addEventListener("change",applyDiaryColors));
  $("#applyTheme").onclick=applyTheme;$("#themeToggle").onclick=()=>{document.body.classList.toggle("dark");$("#settingTheme").value=document.body.classList.contains("dark")?"dark":"light";state.settings.theme=$("#settingTheme").value;persist()};
  if(!state.settings.theme||!state.settings.darkDefault2){state.settings.theme="dark";state.settings.darkDefault2=1;persist();const st=$("#settingTheme");if(st)st.value="dark"}
  if(state.settings.theme==="dark"||(state.settings.theme==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))document.body.classList.add("dark");applyPalette();syncBrand();
  $("#exportData").onclick=async()=>{toast("Backup तयार हुँदैछ…");const copy=JSON.parse(JSON.stringify(state));for(const en of copy.entries||[])for(const m of en.media||[]){if(m.store==="idb"&&m.id&&!m.data){try{const b=await MediaDB.get(m.id);if(b)m.data=await blobToDataUrl(b)}catch{}}}const blob=new Blob([JSON.stringify(copy,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="kabijwe-backup.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);state.settings=state.settings||{};state.settings.lastExport=Date.now();persist();renderInsights();toast("डाटा Export भयो (मिडिया सहित)।")};
  $("#importData").onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const d=JSON.parse(r.result);if(!d||!Array.isArray(d.entries))throw Error();if(!confirm("हालको स्थानीय डाटा बदल्ने?"))return;(async()=>{for(const en of d.entries||[])for(const m of en.media||[]){if(m.data&&/^data:/.test(m.data)){try{const b=await dataUrlToBlob(m.data);const id="m_"+uid();await MediaDB.put(id,b);m.id=id;m.store="idb";m.size=b.size;delete m.data}catch{}}}Object.assign(state,d);persist();renderAll();toast("डाटा Import भयो।")})()}catch{toast("यो Backup फाइल मान्य छैन।")}};r.readAsText(f)};
  $("#clearData").onclick=()=>{if(confirm("सबै स्थानीय डायरी, सम्झना र ढाँचा स्थायी रूपमा मेटाउने?")){localStorage.removeItem(KEY);location.reload()}};
  function npDate(d){const m=String(d||"").match(/^(\d{4})-(\d{2})-(\d{2})/);if(!m)return d||"";const AD=["जनवरी","फेब्रुअरी","मार्च","अप्रिल","मे","जुन","जुलाई","अगस्ट","सेप्टेम्बर","अक्टोबर","नोभेम्बर","डिसेम्बर"];return nepaliNumber(+m[3])+" "+AD[+m[2]-1]+" "+nepaliNumber(m[1])}
  // ---- Home: streak, year heatmap, memories from earlier years, backup reminder ----
  function renderInsights(){const box=$("#diaryInsights");if(!box)return;const N=nepaliNumber,days=new Set(state.entries.map(e=>e.date).filter(Boolean)),today=nptISO();
    const dayStr=t=>new Date(t).toISOString().slice(0,10),base=Date.parse(today+"T00:00:00Z");
    let streak=0;for(let k=0;k<4000;k++){const d=dayStr(base-k*864e5);if(days.has(d))streak++;else if(k===0)continue;else break}
    let best=0,run=0;[...days].sort().forEach((d,i,a)=>{run=i&&(Date.parse(d)-Date.parse(a[i-1])===864e5)?run+1:1;best=Math.max(best,run)});
    const cells=[];const start=base-364*864e5-new Date(base-364*864e5).getUTCDay()*864e5;const counts={};state.entries.forEach(e=>{if(e.date)counts[e.date]=(counts[e.date]||0)+1});
    for(let t=start;t<=base;t+=864e5){const d=dayStr(t),c=counts[d]||0;cells.push('<i class="h'+Math.min(3,c)+(d===today?" t":"")+'" title="'+d+(c?" · "+c+" पाना":"")+'"></i>')}
    const md=today.slice(5),earlier=state.entries.filter(e=>e.date&&e.date.slice(5)===md&&e.date<today&&!(e.openOn&&e.openOn>today)).sort((a,b)=>b.date.localeCompare(a.date));
    const opened=state.entries.filter(e=>e.openOn&&e.openOn<=today&&e.openOn>=dayStr(base-7*864e5));
    const last=state.settings?.lastExport||0,needBackup=state.entries.length&&Date.now()-last>7*864e5;
    box.innerHTML='<div class="ins-stats"><div><b>'+N(streak)+'</b><span>दिन लगातार</span></div><div><b>'+N(best)+'</b><span>सबैभन्दा लामो</span></div><div><b>'+N(state.entries.length)+'</b><span>जम्मा पाना</span></div><div><b>'+N(days.size)+'</b><span>लेखेका दिन</span></div></div>'+
      (()=>{const weeks=Math.ceil(cells.length/7),MS=["जन","फेब","मार्च","अप्रि","मे","जुन","जुला","अग","सेप","अक्टो","नोभे","डिसे"];let lab="",prev=-1;for(let w=0;w<weeks;w++){const m=new Date(start+w*7*864e5).getUTCMonth();lab+='<span>'+(m!==prev&&w>0&&w<weeks-2?MS[m]:"")+'</span>';prev=m}
        const yearDays=Object.keys(counts).filter(d=>d>=dayStr(base-364*864e5)).length;
        return '<div class="ins-heat-card"><div class="ins-heat-top"><b>पछिल्लो एक वर्ष</b><span>'+N(yearDays)+' दिन लेखियो</span></div><div class="ins-heat-months" style="grid-template-columns:repeat('+weeks+',minmax(0,1fr))">'+lab+'</div><div class="ins-heat" role="img" aria-label="पछिल्लो एक वर्षमा '+yearDays+' दिन लेखिएको" style="grid-template-columns:repeat('+weeks+',minmax(0,1fr))">'+cells.join("")+'</div><div class="ins-heat-legend"><span>कम</span><i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><span>धेरै</span></div></div>'})()+
      (earlier.length?'<div class="ins-mem"><b>यही दिन, अघिल्ला वर्षहरूमा</b>'+earlier.slice(0,3).map(e=>'<button type="button" data-open="'+e.id+'">'+esc(N(today.slice(0,4)-e.date.slice(0,4)))+' वर्षअघि · '+esc(e.title||"पाना")+'</button>').join("")+'</div>':"")+
      (opened.length?'<div class="ins-mem"><b>भर्खरै खुलेका पत्र</b>'+opened.map(e=>'<button type="button" data-open="'+e.id+'">💌 '+esc(e.title||"पत्र")+'</button>').join("")+'</div>':"")+
      (needBackup?'<div class="ins-backup"><span>'+(last?"अन्तिम backup "+N(Math.floor((Date.now()-last)/864e5))+" दिनअघि":"अहिलेसम्म backup गरिएको छैन")+'</span><button type="button" id="insBackup">अहिले Backup</button></div>':"");
    box.querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>openPostView(state.entries.find(x=>x.id===b.dataset.open)));const bb=$("#insBackup");if(bb)bb.onclick=()=>$("#exportData").click()}
  ["entryEnergy","entryStress"].forEach(id=>{const i=$("#"+id);if(i)i.addEventListener("input",()=>$("#"+id+"Out").textContent=nepaliNumber(i.value))});
  function renderAccount(){const a=window.MeroAuth?.account?.(),el=$("#accountInfo");if(!el)return;el.textContent=a?a.name+" · @"+a.user+" · खाता बनेको "+new Date(a.created).toISOString().slice(0,10):"खाता छैन";}
  if($("#accLock"))$("#accLock").onclick=()=>window.MeroAuth?.lock();
  if($("#accOut"))$("#accOut").onclick=()=>{if(confirm("साइन आउट गर्ने? फेरि खोल्दा पासवर्ड चाहिन्छ।"))window.MeroAuth?.signOut()};
  if($("#accPass"))$("#accPass").onclick=()=>{const f=$("#accPassForm");f.hidden=!f.hidden;if(!f.hidden)$("#accOld").focus()};if($("#accPassForm"))$("#accPassForm").onsubmit=async ev=>{ev.preventDefault();try{await window.MeroAuth.changePassword($("#accOld").value,$("#accNew").value);$("#accPassForm").reset();$("#accPassForm").hidden=true;toast("पासवर्ड बदलियो।")}catch(e){toast(e.message)}};
  window.addEventListener("mero:unlocked",renderAccount);
  function renderAll(){renderInsights();renderAccount();updateDiaryPagesCount();renderDiary();renderPoetry();renderCalendar();renderMemories();renderTemplates();renderLocationHistory()}

  // Local-first reminders (रिमाइन्डर page). They live inside the main state object and are included in backups.
  const REM_CATS=[["work","काम"],["medicine","औषधि"],["meeting","भेटघाट"],["bill","बिल / भुक्तानी"],["birthday","जन्मदिन"],["other","अरू"]];
  const REM_REPEAT={none:"एक पटक",daily:"हरेक दिन",weekly:"हरेक हप्ता",monthly:"हरेक महिना",yearly:"हरेक वर्ष"};
  let remTab="upcoming", remEditId=null;
  const remDone=r=>r.done||(r.dismissed&&!r.repeat);
  const npN=n=>nepaliNumber(n);
  function remDateParts(ms){const p=nptP(ms);return {y:p.y,m:p.m,d:p.d,hh:p.hh,mm:p.mm}}
  function remDayDiff(ms){const a=remDateParts(ms),b=remDateParts(Date.now());return Math.round((Date.UTC(a.y,a.m-1,a.d)-Date.UTC(b.y,b.m-1,b.d))/864e5)}
  function remClock(ms){const p=remDateParts(ms),h=p.hh,part=h<4?"राति":h<12?"बिहान":h<16?"दिउँसो":h<19?"बेलुका":"राति";return part+" "+npN((h%12)||12)+":"+npN(String(p.mm).padStart(2,"0"))}
  function remWhen(ms){
    const dd=remDayDiff(ms),day=dd===0?"आज":dd===1?"भोलि":dd===-1?"हिजो":dd>1&&dd<7?["आइतबार","सोमबार","मङ्गलबार","बुधबार","बिहीबार","शुक्रबार","शनिबार"][new Date(ms+20700000).getUTCDay()]:"";
    let bs="";try{const b=window.KabijwePanchang.bsEstimate(ms,12);bs=npN(b.day)+" "+b.monthName+(b.year!==window.KabijwePanchang.bsEstimate(Date.now(),12).year?" "+npN(b.year):"")}catch{}
    return (day?day+", ":"")+(day&&Math.abs(dd)<2?"":bs+" · ")+remClock(ms);
  }
  function remRelative(ms){const diff=ms-Date.now(),a=Math.abs(diff),m=Math.round(a/60000);const t=m<1?"अहिले":m<60?npN(m)+" मिनेट":m<1440?npN(Math.round(m/60))+" घण्टा":npN(Math.round(m/1440))+" दिन";return m<1?"अहिले":diff>0?t+"पछि":t+" अघि"}
  function remNext(ms,rep){const d=new Date(ms);if(rep==="daily")d.setDate(d.getDate()+1);else if(rep==="weekly")d.setDate(d.getDate()+7);else if(rep==="monthly")d.setMonth(d.getMonth()+1);else if(rep==="yearly")d.setFullYear(d.getFullYear()+1);return d.getTime()}
  function remLocalInput(ms){const d=new Date(ms-new Date().getTimezoneOffset()*60000).toISOString();return {date:d.slice(0,10),time:d.slice(11,16)}}
  function remCatLabel(c){return (REM_CATS.find(x=>x[0]===c)||REM_CATS[5])[1]}
  function renderReminders(){
    const list=$("#reminderList"),alertBox=$("#reminderAlert");if(!list||!alertBox)return;
    const all=state.reminders||[],now=Date.now();
    const todayList=all.filter(r=>!remDone(r)&&remDayDiff(new Date(r.dueAt).getTime())<=0);
    const upcoming=all.filter(r=>!remDone(r)).sort((a,b)=>new Date(a.dueAt)-new Date(b.dueAt));
    const done=all.filter(remDone).sort((a,b)=>new Date(b.doneAt||b.dueAt)-new Date(a.doneAt||a.dueAt));
    const counts={upcoming:upcoming.length,today:todayList.length,done:done.length};
    document.querySelectorAll("[data-remtab]").forEach(b=>{b.classList.toggle("on",b.dataset.remtab===remTab);const c=b.querySelector("b");if(c)c.textContent=counts[b.dataset.remtab]?npN(counts[b.dataset.remtab]):""});
    const rows=remTab==="today"?todayList.sort((a,b)=>new Date(a.dueAt)-new Date(b.dueAt)):remTab==="done"?done:upcoming;
    list.innerHTML=rows.length?rows.map(r=>{
      const due=new Date(r.dueAt).getTime(),overdue=!remDone(r)&&due<=now;
      return '<article class="rem-item'+(overdue?' is-due':'')+(remDone(r)?' is-done':'')+'" data-reminder-id="'+esc(r.id)+'">'+
        '<button type="button" class="rem-check" data-rem-done="'+esc(r.id)+'" aria-label="'+(remDone(r)?'फेरि खोल्नुहोस्':'सकियो')+'">'+(remDone(r)?'✓':'')+'</button>'+
        '<div class="rem-copy"><b>'+esc(r.title)+'</b><span class="rem-when">'+remWhen(due)+(remDone(r)?'':' · <em>'+remRelative(due)+'</em>')+'</span>'+
        (r.note?'<span class="rem-note">'+esc(r.note)+'</span>':'')+
        '<span class="rem-tags"><i>'+remCatLabel(r.category)+'</i>'+(r.repeat&&r.repeat!=="none"?'<i>↻ '+REM_REPEAT[r.repeat]+'</i>':'')+'</span></div>'+
        '<div class="rem-actions">'+(overdue?'<button type="button" class="small-btn" data-rem-snooze="'+esc(r.id)+'">+१० मिनेट</button>':'')+
        (remDone(r)?'':'<button type="button" class="small-btn" data-rem-edit="'+esc(r.id)+'">सम्पादन</button>')+
        '<button type="button" class="small-btn rem-del" data-reminder-dismiss="'+esc(r.id)+'" aria-label="मेटाउनुहोस्">मेटाउनुहोस्</button></div></article>';
    }).join(""):'<p class="rem-empty">'+(remTab==="done"?"सकिएका रिमाइन्डर यहाँ देखिन्छन्।":remTab==="today"?"आज केही सम्झनुपर्ने छैन।":"अहिलेसम्म कुनै रिमाइन्डर छैन। माथिबाट थप्नुहोस्।")+'</p>';
    const dueNow=all.filter(r=>r.fired&&!remDone(r)&&new Date(r.dueAt).getTime()<=now);
    if(dueNow.length){alertBox.hidden=false;alertBox.innerHTML='<b>सम्झनुपर्ने कुरा</b>'+dueNow.map(r=>'<p>'+esc(r.title)+' <small>'+remClock(new Date(r.dueAt).getTime())+'</small></p>').join('')+'<div class="rem-alert-actions"><button type="button" class="small-btn" id="snoozeDueReminders">+१० मिनेट</button><button type="button" class="reminder-alert-close" id="dismissDueReminders">सकियो</button></div>';}
    else{alertBox.hidden=true;alertBox.textContent="";}
    const perm=$("#reminderPermState"),permBtn=$("#enableReminderNotifications");
    if(perm&&permBtn){const st="Notification" in window?Notification.permission:"unsupported";perm.textContent=st==="granted"?"सूचना सक्रिय छ।":st==="denied"?"सूचना रोकिएको छ — फोनको browser सेटिङबाट खोल्नुहोस्।":st==="unsupported"?"यो browser मा सूचना चल्दैन; एप खुला हुँदा सन्देश देखिन्छ।":"सूचना पाउन अनुमति दिनुहोस्।";permBtn.hidden=st!=="default";}
    const badge=$("#remBadge");if(badge){badge.textContent=todayList.length?npN(todayList.length):"";badge.hidden=!todayList.length}
  }
  function notifyReminder(reminder){
    const title="Mero diary · रिमाइन्डर";
    const options={body:reminder.title+(reminder.note?" — "+reminder.note:""),tag:"kabijwe-reminder-"+reminder.id,renotify:true,data:{reminderId:reminder.id},icon:"./icons/icon.svg",badge:"./icons/icon.svg"};
    if(navigator.serviceWorker){
      navigator.serviceWorker.ready.then(reg=>{
        if(reg.active)reg.active.postMessage({type:"SHOW_REMINDER_NOTIFICATION",title,options});
        else if(reg.showNotification)reg.showNotification(title,options);
      }).catch(()=>{});
    }
    try{toast("रिमाइन्डर: "+reminder.title)}catch{}
  }
  function checkDueReminders(){
    const now=Date.now();let changed=false;
    (state.reminders||[]).forEach(r=>{
      if(!remDone(r)&&!r.fired&&Number.isFinite(new Date(r.dueAt).getTime())&&new Date(r.dueAt).getTime()<=now){
        r.fired=true;r.firedAt=new Date(now).toISOString();changed=true;notifyReminder(r);
      }
    });
    if(changed){persist();renderReminders();}
  }
  function remMarkDone(r){
    if(r.repeat&&r.repeat!=="none"){let t=new Date(r.dueAt).getTime();do{t=remNext(t,r.repeat)}while(t<=Date.now());r.dueAt=new Date(t).toISOString();r.fired=false;r.lastDoneAt=new Date().toISOString();toast("सकियो · अर्को पटक "+remWhen(t));}
    else{r.done=true;r.doneAt=new Date().toISOString();}
  }
  function remSnooze(r,min=10){r.dueAt=new Date(Date.now()+min*60000).toISOString();r.fired=false;}
  function remResetForm(){
    const f=$("#reminderForm");if(!f)return;f.reset();remEditId=null;
    const v=remLocalInput(Date.now()+3600e3);$("#reminderDate").value=v.date;$("#reminderTime").value=v.time.slice(0,3)+"00";
    $("#reminderSubmit").textContent="＋ रिमाइन्डर थप्नुहोस्";$("#reminderCancel").hidden=true;
    document.querySelectorAll("[data-remcat]").forEach(b=>b.classList.toggle("on",b.dataset.remcat==="other"));$("#reminderCategory").value="other";
  }
  $("#reminderForm")?.addEventListener("submit",e=>{
    e.preventDefault();
    const title=$("#reminderTitle").value.trim(),date=$("#reminderDate").value,time=$("#reminderTime").value||"08:00";
    if(!title||!date){toast("के सम्झनुपर्ने र मिति भर्नुहोस्।");return;}
    const due=new Date(date+"T"+time);
    if(!Number.isFinite(due.getTime())){toast("मिति र समय मान्य छैन।");return;}
    const data={title,dueAt:due.toISOString(),repeat:$("#reminderRepeat").value,category:$("#reminderCategory").value,note:$("#reminderNote").value.trim()};
    if(remEditId){const r=state.reminders.find(x=>x.id===remEditId);if(r){Object.assign(r,data,{fired:false,done:false,dismissed:false})}toast("रिमाइन्डर बदलियो।");}
    else{let ctx=null;try{ctx=getContextSnapshot()}catch{}state.reminders.push(Object.assign({id:uid(),createdAt:new Date().toISOString(),context:ctx,fired:false,dismissed:false,done:false},data));toast("रिमाइन्डर सुरक्षित भयो · "+remWhen(due.getTime()));}
    persist();remResetForm();remTab="upcoming";renderReminders();checkDueReminders();
  });
  $("#reminderCancel")?.addEventListener("click",remResetForm);
  document.querySelectorAll("[data-remquick]").forEach(b=>b.addEventListener("click",()=>{
    const now=new Date(),k=b.dataset.remquick;let t;
    if(k==="1h")t=new Date(now.getTime()+3600e3);
    else if(k==="eve"){t=new Date(now);t.setHours(20,0,0,0);if(t<=now)t.setDate(t.getDate()+1)}
    else if(k==="tmr"){t=new Date(now);t.setDate(t.getDate()+1);t.setHours(8,0,0,0)}
    else if(k==="week"){t=new Date(now);t.setDate(t.getDate()+7);t.setHours(9,0,0,0)}
    const v=remLocalInput(t.getTime());$("#reminderDate").value=v.date;$("#reminderTime").value=v.time;
  }));
  document.querySelectorAll("[data-remcat]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-remcat]").forEach(x=>x.classList.toggle("on",x===b));$("#reminderCategory").value=b.dataset.remcat}));
  document.querySelectorAll("[data-remtab]").forEach(b=>b.addEventListener("click",()=>{remTab=b.dataset.remtab;renderReminders()}));
  $("#enableReminderNotifications")?.addEventListener("click",async()=>{
    if(!("Notification" in window)){toast("यो browser मा notification उपलब्ध छैन।");return;}
    try{const permission=await Notification.requestPermission();toast(permission==="granted"?"सूचना अनुमति सक्रिय भयो।":permission==="denied"?"सूचना अनुमति अस्वीकार भयो।":"सूचना अनुमति दिइएन।");}catch{toast("सूचना अनुमति लिन सकिएन।");}
    renderReminders();
  });
  $("#reminderList")?.addEventListener("click",e=>{
    const find=id=>state.reminders.find(r=>r.id===id);
    const del=e.target.closest("[data-reminder-dismiss]"),dn=e.target.closest("[data-rem-done]"),sn=e.target.closest("[data-rem-snooze]"),ed=e.target.closest("[data-rem-edit]");
    if(del){if(!confirm("यो रिमाइन्डर मेटाउने?"))return;state.reminders=state.reminders.filter(r=>r.id!==del.dataset.reminderDismiss);}
    else if(dn){const r=find(dn.dataset.remDone);if(!r)return;if(remDone(r)){r.done=false;r.dismissed=false;r.fired=false;}else remMarkDone(r);}
    else if(sn){const r=find(sn.dataset.remSnooze);if(r){remSnooze(r);toast("१० मिनेटपछि फेरि सम्झाउनेछु।")}}
    else if(ed){const r=find(ed.dataset.remEdit);if(!r)return;remEditId=r.id;$("#reminderTitle").value=r.title;const v=remLocalInput(new Date(r.dueAt).getTime());$("#reminderDate").value=v.date;$("#reminderTime").value=v.time;$("#reminderRepeat").value=r.repeat||"none";$("#reminderNote").value=r.note||"";$("#reminderCategory").value=r.category||"other";document.querySelectorAll("[data-remcat]").forEach(x=>x.classList.toggle("on",x.dataset.remcat===(r.category||"other")));$("#reminderSubmit").textContent="परिवर्तन सुरक्षित गर्नुहोस्";$("#reminderCancel").hidden=false;$("#reminderTitle").focus();$("#reminderForm").scrollIntoView({behavior:"smooth",block:"start"});return;}
    else return;
    persist();renderReminders();
  });
  $("#reminderAlert")?.addEventListener("click",e=>{
    const due=(state.reminders||[]).filter(r=>r.fired&&!remDone(r)&&new Date(r.dueAt).getTime()<=Date.now());
    if(e.target.id==="dismissDueReminders")due.forEach(remMarkDone);
    else if(e.target.id==="snoozeDueReminders")due.forEach(r=>remSnooze(r));
    else return;
    persist();renderReminders();
  });
  remResetForm();
  renderReminders();
  checkDueReminders();
  window.setInterval(checkDueReminders,15000);
  window.setInterval(renderReminders,60000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden){checkDueReminders();renderReminders()}});

  window.MeroApp={hydrateMedia,mediaSrcAttr,solarInfo:()=>{try{if(!solar||solar.polar)return null;const g=solarWaveGeometry();return {sunriseMins:g.sunriseMins,sunsetMins:g.sunsetMins}}catch{return null}},introText:c=>autoIntroText(c||curEditorCtx||getContextSnapshot()),get editorContext(){return curEditorCtx||getContextSnapshot()},state,persist,toast,showPage:n=>showPage(n),openEditor:e=>openEditor(e),renderBookPage:()=>renderBookPage(),bookEntry:()=>activeBookEntries[activeBookIndex],get pendingMedia(){return pendingEntryMedia},updateMediaPreview:()=>updateMediaPreview(),storeMediaBlob:(b,n,t)=>storeMediaBlob(b,n,t),openDaySheet:e=>openDaySheet(e),openPostView:e=>openPostView(e),renderAll:()=>renderAll(),renderLocationHistory,
    addReminder:({title,dueAt,repeat="none",category="other",note=""})=>{let ctx=null;try{ctx=getContextSnapshot()}catch{}state.reminders.push({id:uid(),title,dueAt,repeat,category,note,createdAt:new Date().toISOString(),context:ctx,fired:false,dismissed:false,done:false});persist();renderReminders();checkDueReminders();toast("रिमाइन्डर राखियो · "+remWhen(new Date(dueAt).getTime()))}};
  window.setInterval(updateSolarPosition,1000);
  updateLetter();renderAll();
  if("serviceWorker" in navigator && location.protocol!=="file:")navigator.serviceWorker.register("./sw.js").catch(()=>{});
})();