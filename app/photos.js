// Photos behind the projector slides. Every slide of a hymn gets its own photo, chosen by its words.
// Each row: file name in photos/, shade (0 to 1, how much the photo is darkened so white words stay easy to read),
// and the beginnings of the words it suits: English | Tagalog | Cebuano. To add a photo, put a wide JPG in photos/ and add a row.
// All are free to use. Unsplash photos from before June 2017 and NASA photos are public domain (cross, shore, beacon, path, morning, frost, waterfall,
// church, rays, meadow, wheat, farm, blossom, bible, milkyway, calmsea and woods through Wikimedia Commons; flowers, bird, pilgrims and
// peaks through Budgie; startrails, crag, canyon, dunes, buttes, earth, nebula, glory, stillwater and moon through Pop!_OS; cleft and pier through elementary).
// pasture, footprints, fern, waves, valley, dahlia and petals have the Unsplash licence, nightpeak the Pexels licence; sheep is a CC0 photo from Pixabay by analogicus.
const PHOTOS=[
  ["sheep",0.61,"shepherd sheep flock lamb fold astray|pastol tupa kawan kordero ligaw|magbalantay karnero panon"],
  ["bible",0.62,"bible word scripture book page truth read promise law|biblia salita kasulatan aklat pangako kautusan|pulong kasulatan basahon saad balaod"],
  ["wheat",0.61,"harvest reap sheaves grain wheat bread sow seed thank|ani aanihin binhi trigo tinapay salamat|ani liso trigo tinapay salamat"],
  ["farm",0.65,"harvest field plow labor work toil sow thank|bukid gawa gumawa paglilingkod|uma buhat alagad"],
  ["blossom",0.65,"flower blossom spring lily fair beauti|bulaklak liryo ganda|bulak liryo anyag"],
  ["milkyway",0.3,"star heaven sky host universe angel|bituin langit tala anghel|bitoon langit manulonda"],
  ["calmsea",0.54,"evening sea calm peace rest shore|dagat gabi payapa kapayapaan|dagat gabii kalinaw"],
  ["woods",0.6,"morn light sun wood tree dawn|umaga liwanag araw|buntag kahayag adlaw"],
  ["cross",0.61,"cross calvary crucif nail thorn bleed bled blood lamb died slain redeem atone ransom tree|krus kalbaryo dugo namatay ipinako tinubos tubos kordero|krus kalbaryo dugo namatay gilansang gitubos tubos"],
  ["beacon",0.42,"light lamp lighthouse beacon shine dark guide watch gleam harbor burning word|ilaw tanglaw liwanag dilim gabay|suga kahayag kangitngit giya"],
  ["shore",0.56,"shore storm billow wave sea anchor sail ship tempest haven harbor pilot coast|dagat alon bagyo baybay daungan angkla|dagat balod bagyo baybayon dunggoanan angkla"],
  ["waves",0.57,"sea ocean wave deep billow tide flood foam mighty|dagat karagatan alon lalim|lawod dagat balod lawom"],
  ["pier",0.5,"evening sunset shore haven sabbath rest wait peace calm abide eventide day|takipsilim gabi sabbath pahinga payapa kapayapaan|kilumkilom gabii igpapahulay pahulay kalinaw"],
  ["morning",0.65,"morn dawn sun rise risen arose awake new day coming wake|umaga bukang araw nabuhay gising bago darating|buntag adlaw nabanhaw bag-o pagmata moabot"],
  ["frost",0.58,"winter snow white cold bleak western sunset|taglamig niyebe puti|tingtugnaw niyebe puti"],
  ["path",0.46,"path way wander lead lost stray journey dark wood lonely road|daan landas ligaw akay patnubay|dalan nahisalaag mandu giya"],
  ["footprints",0.35,"footstep foot step follow walk trace path road|yapak hakbang sumunod sundan lakad|tunob lakang sunod lakaw"],
  ["pilgrims",0.56,"pilgrim journey march travel desert wilderness climb onward soldier canaan band zion army stranger|manlalakbay lakbay ilang kawal sion|magpapanaw panaw kamingawan sundalo sion"],
  ["dunes",0.57,"desert wilderness sand barren thirst weary east wise king bethlehem|disyerto ilang uhaw pagod silangan betlehem|disyerto kamingawan uhaw sidlakan betlehem"],
  ["startrails",0.3,"star heaven sky skies night angel bethlehem host silent glad tidings|bituin tala langit gabi anghel betlehem|bitoon langit gabii manulonda betlehem"],
  ["moon",0.3,"moon night sleep slumber midnight silent dark|buwan gabi tulog hatinggabi|bulan gabii katulog tungang"],
  ["nightpeak",0.52,"watch night midnight star mount silent olive gethsemane alone|gabi magpuyat bundok getsemani|gabii pagtukaw bukid getsemani"],
  ["earth",0.36,"world earth nation land globe mission tell gospel lands isles kingdom people|mundo daigdig sanlibutan bansa ebanghelyo|kalibutan nasod kanasoran ebanghelyo"],
  ["nebula",0.54,"heaven creat universe worlds glory throne infinite power almighty space|langit nilalang lumikha luwalhati makapangyarihan trono|langit gibuhat magbubuhat himaya makagagahom trono"],
  ["glory",0.5,"glory king crown majesty trumpet cloud angel throne reign hosanna alleluia hallelujah|luwalhati hari korona trumpeta ulap anghel|himaya hari korona trompeta panganod manulonda"],
  ["crag",0.54,"rock refuge fortress strong sure foundation strength might stand|bato kanlungan moog matibay lakas|bato dalangpanan kuta lig-on kusog"],
  ["cleft",0.53,"cleft rock hide hid shelter refuge safe ages|bato taguan kanlungan ligtas|bato tagoanan dalangpanan luwas"],
  ["buttes",0.6,"rock shadow tower creat works weary mighty noon|bato anino nilalang gawa|bato landong gibuhat buhat"],
  ["canyon",0.41,"deep depth height wide evening ages grace wonder great creat|lalim lawak biyaya dakila|lawom halapad grasya daku"],
  ["peaks",0.61,"mount mountain hill high majesty great strength praise snow summit|bundok burol mataas dakila purihin|bukid bungtod hataas daku dayega"],
  ["valley",0.58,"valley vale hill river beautiful land canaan home shadow|lambak ilog lupain tahanan|walog suba yuta puloy-anan"],
  ["stillwater",0.6,"still peace quiet calm rest water peaceful sabbath gentle|payapa tahimik kapahingahan tubig katahimikan|kalinaw hilom kapahulayan tubig malinawon"],
  ["pasture",0.58,"pasture shepherd sheep flock green field fold feed lead meadow land|pastol tupa pastulan luntian parang|magbalantay karnero sibsibanan lunhaw"],
  ["waterfall",0.6,"fountain stream flow river water spring wash cleanse living rain shower clean pour|bukal ilog tubig hugas agos ulan linis|tuburan suba tubig hugas agos ulan hinlo"],
  ["meadow",0.56,"field harvest reap sow seed grain grass wind breath breathe spirit breeze blow|bukid ani binhi hangin hininga espiritu|uma ani liso hangin gininhawa espiritu"],
  ["fern",0.3,"grow green life garden tree leaf branch vine abide earth|buhay halaman halamanan puno sanga|kinabuhi tanom tanaman kahoy sanga"],
  ["flowers",0.49,"flower fair lily beauti sweet children child little gentle small bright|bulaklak bata munti ganda|bulak bata gamay anyag"],
  ["dahlia",0.56,"rose flower bloom love fair sweet beauti heart lover tender|rosas pag-ibig ibig puso bulaklak|rosas gugma kasingkasing bulak"],
  ["petals",0.62,"joy glad sunshine sunlight happy rejoice smile sing song cheer bright|galak saya tuwa awit maligaya|kalipay malipayon awit maya"],
  ["bird",0.62,"sparrow bird wing dove sing fly care voice|ibon maya pakpak kalapati|langgam pako salampati"],
  ["church",0.55,"church temple house sabbath bell gather assemble worship home zion congregation|iglesia simbahan templo sabbath pagsamba tahanan bahay|iglesya simbahan templo igpapahulay pagsimba balay"],
  ["rays",0.54,"pray prayer light holy spirit ray shine heavenly sunlight presence glory bless|dalangin panalangin banal liwanag espiritu pagpala|ampo balaan kahayag espiritu panalangin"]
];
// Used when no word points to a photo, calmest first.
const CALM_PHOTOS="stillwater morning pasture valley pier rays calmsea peaks waves canyon flowers meadow fern buttes waterfall dahlia frost crag glory cleft petals woods startrails milkyway nebula".split(' ').filter(n=>PHOTOS.some(p=>p[0]===n));
// Words found in nearly every hymn count for less, so "cross" or "sea" decides before "love" or "glory".
const COMMON=new Set('love heart glory heaven light holy day joy sing song praise king life home world gugma langit himaya luwalhati awit pag-ibig'.split(' '));
const seed=s=>{let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h};
const plain=s=>' '+s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z-]+/g,' ')+' ';

// One photo for each slide text. The best matches are given out first and no photo is used twice in a hymn; a refrain keeps its photo.
function choosePhotos(title,texts){
  const all=[...new Set(texts)],pick=new Map(),used=new Set(),start=seed(title),fits=[];
  const head=plain(title),body=all.map((s,i)=>plain(i?s:all.join(' ')));
  PHOTOS.forEach((p,k)=>{
    const keys=p[2].split(/[ |]+/);
    all.forEach((s,i)=>{let n=0;for(const w of keys){const c=COMMON.has(w)?.55:1;if(body[i].includes(' '+w))n+=c*(i?1:.3);if(head.includes(' '+w))n+=c*(i?.25:1.2)}
      if(n>=.5)fits.push([n+(start+k*37)%97/400,s,p])});
  });
  fits.sort((a,b)=>b[0]-a[0]);
  for(const[,s,p]of fits)if(!pick.has(s)&&!used.has(p[0])){pick.set(s,p);used.add(p[0])}
  let j=start;
  for(const s of all)if(!pick.has(s)){
    let n,tries=0;do n=CALM_PHOTOS[j++%CALM_PHOTOS.length];while(used.has(n)&&++tries<CALM_PHOTOS.length);
    pick.set(s,PHOTOS.find(p=>p[0]===n));used.add(n);
  }
  return texts.map(s=>pick.get(s));
}
