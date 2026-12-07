// Sword landmarks in the source artwork. They are transformed with the imported
// poses, then with the displayed sprite, so trails cannot drift away from the blade.
const normalized=rows=>rows.map(r=>r.map((v,i)=>v/(i%2?683:2048)));
export const RURIK_COMBO_ART={
  ulric:[
    normalized([[230,365,345,160],[575,305,386,277],[1005,325,1236,325],[1585,325,1767,325],[1928,366,2030,210]]),
    normalized([[146,432,11,530],[702,415,863,448],[1164,278,1298,175],[1565,193,1631,21],[1891,203,1702,137]]),
    normalized([[225,390,338,220],[649,217,484,113],[1010,187,955,12],[1558,454,1637,610],[1955,490,2033,617]]),
  ],
  ulricOath:[
    normalized([[247,328,365,208],[525,306,363,279],[1029,311,806,299],[1577,328,1736,331],[1910,327,2032,210]]),
    normalized([[146,434,14,519],[702,415,863,443],[1164,275,1294,175],[1567,195,1624,28],[1891,203,1714,132]]),
    normalized([[249,392,377,279],[621,217,469,136],[979,184,898,18],[1488,469,1558,612],[1910,504,2012,618]]),
  ],
};

// Which poses play in each part of the swing (startup / active / recovery frames are spread
// over them). 2: THE RISING CLEAVE (ChatGPT 2026-12-07): blade dragged low behind him and HELD
// through the wind-up (the weight of it), then up under him, through the man and over his
// head, where it stays for the overhead chop that follows.
const PHASES=[
  seq=>({startup:seq([0,1]),active:seq([2,3]),recovery:seq([3,4])}),
  seq=>({startup:seq([0]),active:seq([1,2,3]),recovery:seq([3,4])}),
  seq=>({startup:seq([0,1,2]),active:seq([3]),recovery:seq([3,4])}),
];

export function installRurikCombo(strips,overrides){
  for(const [key,blades]of Object.entries(RURIK_COMBO_ART)){
    for(let i=0;i<3;i++){
      const name=['swingCrossV2','swingReturnV2','swingChopV2'][i];
      strips[key][name]={file:`assets/sprites/strips/rurik-combo-v2/${key}-${i+1}.png`,frames:5,ref:0,target:116,ground:'drawn',wide:35,swords:blades[i]};
      const seq=ids=>ids.map(j=>`${name}:${j}`);
      overrides[key][`light${i+1}`]={needs:[name],phases:PHASES[i](seq)};
    }
  }
}
