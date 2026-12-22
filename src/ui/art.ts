// Everything drawn for the interface: the lettering, the courier, the kite and the tower on the loading sheet. All of it is made for
// this game, except the letter outlines, which start from Londrina Solid Black (OFL). These strings are constants: no player text gets in.

/** Outlines from Londrina Solid Black (OFL), with the lower line stretched into steps. Order: S K Y C L I M B. */
export const LETTERS = [
  'M382 -1252Q333 -1252 296 -1263Q298 -1273 298 -1277Q298 -1300 281 -1315Q264 -1330 243 -1330Q228 -1330 216 -1320Q205 -1311 203 -1292Q200 -1283 200 -1276L201 -1267Q201 -1265 201 -1265Q208 -1244 222 -1236Q235 -1228 254 -1225Q304 -1218 355 -1188Q406 -1158 437 -1118Q456 -1092 467 -1060Q478 -1029 478 -999Q478 -947 455 -898Q429 -842 375 -811Q321 -780 257 -780Q192 -780 130 -806Q69 -831 31 -879Q-7 -927 -3 -990L-3 -999Q26 -1004 61 -1004Q91 -1004 112 -1003Q131 -1002 180 -1002Q181 -972 198 -955Q216 -938 239 -938Q259 -938 272 -951Q286 -964 286 -988Q286 -997 285 -1002Q280 -1039 250 -1054Q220 -1069 169 -1079L154 -1082Q111 -1090 79 -1117Q43 -1152 25 -1192Q7 -1232 7 -1272Q7 -1337 46 -1394Q86 -1452 149 -1478Q188 -1494 246 -1494Q321 -1494 383 -1466Q429 -1442 456 -1403Q483 -1364 483 -1311Q483 -1291 477 -1259L465 -1259Q423 -1252 382 -1252Z',
  'M957 -837Q924 -829 886 -829Q867 -829 833 -831Q822 -832 792 -832Q765 -864 744 -904Q723 -943 697 -1002Q692 -1012 688 -1024Q685 -1037 685 -1039L682 -1051L678 -1064Q678 -1013 680 -937Q682 -875 682 -838Q646 -828 598 -828Q549 -828 506 -838Q502 -925 502 -1035Q502 -1154 505 -1272Q508 -1392 508 -1539Q541 -1540 601 -1538Q620 -1537 672 -1537Q673 -1499 673 -1351L673 -1331Q706 -1384 727 -1427Q762 -1494 794 -1539L860 -1538Q911 -1540 956 -1533Q944 -1491 923 -1450Q902 -1408 864 -1342L858 -1332Q820 -1272 785 -1194Z',
  'M1091 -891Q1076 -891 1050 -889L1008 -888Q988 -888 962 -891Q986 -963 1054 -1139L1095 -1243Q1085 -1283 1070 -1322Q1055 -1360 1032 -1413Q1005 -1480 992 -1516Q978 -1552 968 -1592Q987 -1591 1027 -1595Q1059 -1599 1074 -1599Q1109 -1599 1132 -1586Q1141 -1549 1160 -1494Q1178 -1439 1195 -1396Q1200 -1406 1227 -1487Q1257 -1577 1261 -1585Q1316 -1596 1370 -1596Q1403 -1596 1428 -1592Q1404 -1502 1369 -1418Q1334 -1335 1274 -1209Q1226 -1111 1194 -1038Q1162 -964 1137 -888Q1113 -891 1091 -891Z',
  'M189 -348Q189 -286 192 -244Q195 -217 208 -192Q221 -166 239 -157Q274 -155 292 -189L291 -189Q300 -208 300 -246Q300 -276 304 -293Q329 -289 352 -289L398 -290Q434 -290 466 -282Q478 -247 478 -209Q478 -152 450 -101Q421 -50 371 -18Q321 14 260 16Q242 19 218 19Q140 19 81 -16Q22 -51 15 -121Q10 -221 10 -336Q10 -431 11 -492L12 -537Q11 -552 14 -572Q18 -591 24 -606Q33 -629 48 -652Q62 -675 78 -690Q99 -707 140 -719Q179 -731 221 -731Q289 -731 349 -700Q409 -668 445 -614Q481 -559 481 -495Q481 -457 467 -419Q425 -410 397 -410Q359 -410 292 -423L289 -461Q287 -507 278 -530Q268 -554 237 -553Q236 -553 234 -552Q233 -552 230 -552L231 -552Q200 -547 197 -531Q195 -527 192 -468Q189 -409 189 -348Z',
  'M952 -37Q952 -16 948 -8Q945 1 938 3Q931 5 914 5L907 5L891 4L865 5Q803 7 682 7Q567 7 499 6L499 -17Q506 -182 506 -349Q506 -398 504 -573L504 -597L504 -634Q503 -651 503 -695L502 -760Q516 -765 541 -768Q566 -772 591 -772Q619 -772 647 -768Q675 -764 692 -757Q690 -685 690 -642Q690 -582 692 -462Q693 -347 693 -230L693 -165Q726 -165 774 -162L827 -160Q869 -157 906 -157Q932 -157 952 -159Q952 -136 951 -129L951 -130Q949 -103 950 -91L951 -72Q952 -60 952 -37Z',
  'M1172 -814Q1172 -697 1169 -578Q1165 -305 1165 -214Q1165 -109 1171 -5Q1156 10 1093 10Q1057 10 1040 9L1028 8L1010 7Q990 7 959 15Q965 -72 965 -170Q965 -209 963 -285L962 -343Q958 -564 958 -630Q958 -729 967 -825Q980 -827 995 -827Q1003 -827 1017 -826Q1031 -824 1050 -825Q1102 -822 1133 -823L1172 -823Z',
  'M1592 3Q1588 3 1573 4Q1558 4 1499 5Q1497 -49 1497 -90L1490 -310L1478 -287Q1463 -260 1454 -249Q1446 -238 1436 -238Q1414 -239 1384 -310Q1383 -300 1384 -284Q1384 -268 1384 -259L1384 -234Q1384 -137 1393 0Q1350 7 1306 7L1238 5L1224 5Q1221 5 1220 4Q1219 4 1219 2L1218 -9Q1216 -47 1216 -165Q1216 -303 1219 -857Q1234 -862 1250 -864Q1267 -866 1298 -866L1347 -865Q1369 -865 1380 -866Q1393 -851 1403 -828Q1413 -805 1440 -734Q1441 -736 1446 -754Q1452 -772 1493 -871Q1506 -868 1527 -868Q1543 -868 1581 -870L1665 -872L1661 8Q1629 3 1592 3Z',
  'M2169 -181Q2169 -164 2166 -144Q2150 -55 2083 -22Q2016 10 1911 10Q1880 10 1717 -2Q1714 -77 1714 -242Q1714 -421 1715 -905L1715 -1035Q1803 -1060 1884 -1060Q1997 -1060 2070 -1010Q2142 -961 2142 -508Q2142 -435 2091 -349L2091 -350Q2089 -346 2089 -344Q2089 -341 2095 -335L2095 -334Q2133 -286 2151 -254Q2169 -223 2169 -181ZM1946 -882Q1930 -884 1921 -884Q1895 -886 1882 -889Q1885 -872 1885 -497L1885 -461Q1885 -436 1886 -422L1915 -422Q1959 -422 1975 -452Q1988 -476 1988 -491Q1988 -500 1984 -508Q1969 -876 1946 -882ZM1978 -238L1978 -237Q1973 -248 1964 -257Q1955 -266 1946 -268Q1930 -272 1899 -274Q1896 -274 1892 -274Q1889 -273 1885 -274Q1875 -232 1875 -201Q1875 -165 1886 -145Q1922 -144 1942 -148Q1963 -151 1977 -168Q1984 -178 1984 -201Q1984 -218 1978 -238Z',
];

/** The string through the title, from the courier's hand down to the menu. */
const THREAD = 'M2081 -1488C2160 -1260 2330 -1040 2215 -840C2120 -690 1960 -650 1860 -600C1720 -530 1600 -650 1470 -600C1330 -545 1290 -330 1150 -350C1000 -375 930 -560 760 -520C600 -480 540 -310 400 -345C270 -380 190 -480 70 -390C-70 -280 -110 -60 -110 60';
/** Where the string passes in front of a letter. Elsewhere the letters cover it. */
const FRONT: [number, number, number, number][] = [[1690, -800, 190, 400], [1180, -720, 262, 460], [480, -640, 215, 330], [-20, -600, 235, 460]];

const bowShape = 'M0 0L-58 -36L-64 30ZM0 0L58 -30L62 36Z';
const bows = (at: [number, number, number][]): string => at.map(([x, y, r]) => `<path d="${bowShape}" transform="translate(${x} ${y}) rotate(${r})"/>`).join('');

/** Diamond kite, about 300 wide and 420 tall, tied at its middle. */
export const KITE = `<g class="kite"><path d="M0 -190L150 -20L0 250L-150 -20Z" fill="var(--paper)" stroke="var(--paper)" stroke-width="44" stroke-linejoin="round"/>
<path d="M0 -190L150 -20L0 250L-150 -20Z" fill="var(--red)"/><path d="M0 -190L150 -20H0ZM0 250L-150 -20H0Z" fill="var(--red-dark)"/>
<path d="M0 -190V250M-150 -20H150" stroke="var(--ink)" stroke-width="12" fill="none"/></g>`;

const COURIER = `<g class="courier">
<path d="M-34 -86V-10M34 -86V-10" stroke="var(--ink)" stroke-width="34"/><path d="M-52 0h44v-22h-34zM18 0h50l-10 -22h-40z" fill="var(--ink)"/>
<path d="M44 -232L112 -372" stroke="var(--coat)" stroke-width="46" stroke-linecap="round"/><circle cx="121" cy="-388" r="23" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="9"/>
<path d="M-36 -262C-64 -190 -92 -120 -104 -66C-50 -48 60 -48 106 -66C92 -130 66 -200 42 -262Z" fill="var(--coat)"/>
<path d="M-40 -228C-74 -190 -92 -160 -96 -128" stroke="var(--coat)" stroke-width="42" stroke-linecap="round" fill="none"/>
<path d="M40 -244L-70 -112" stroke="var(--ink)" stroke-width="13"/><path d="M-122 -138h78v62h-78z" fill="var(--ink)"/>
<path d="M-70 -262C-88 -340 -46 -402 38 -420C30 -396 76 -366 78 -304C80 -258 46 -236 2 -236C-36 -236 -62 -244 -70 -262Z" fill="var(--coat)"/>
<ellipse cx="36" cy="-306" rx="32" ry="38" fill="var(--paper-2)"/><circle cx="48" cy="-316" r="7" fill="var(--ink)"/></g>`;

/** The title. The viewBox holds the letters. */
export const TITLE = `<svg class="title-art" viewBox="-200 -1640 2460 1690" aria-hidden="true" focusable="false">
<defs><mask id="ti-front" maskUnits="userSpaceOnUse" x="-300" y="-2600" width="4800" height="4000">${FRONT.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>`).join('')}</mask>
<filter id="ti-print" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency=".034" numOctaves="4" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -16 12.1" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter></defs>
<path class="string" d="${THREAD}"/>
<g fill="var(--ink)" filter="url(#ti-print)">${LETTERS.map((d) => `<path d="${d}"/>`).join('')}</g>
<g mask="url(#ti-front)"><path class="string halo" d="${THREAD}"/><path class="string" d="${THREAD}"/></g>
<g transform="translate(1946 -1054) scale(1.12)">${COURIER}</g></svg>`;

/** The kite above the title. A drawing of its own: it sways, and moving anything inside the title would repaint the worn letters every frame. */
export const FLIGHT = `<svg class="flight" viewBox="-200 -1640 2460 1690" aria-hidden="true" focusable="false"><path class="string far" d="M2081 -1488C2300 -1580 2560 -1400 2790 -1430S3110 -1560 3250 -1650"/><g class="flying" transform="translate(3280 -1672) rotate(24)">${KITE}<g fill="var(--red)"><path d="M0 250C60 330 -70 400 10 500S-30 640 20 700" fill="none" class="string"/>${bows([[8, 350, 12], [-8, 480, -20], [4, 610, 14]])}</g></g></svg>`;

/** Little raincoat for the colour picker. */
export const COAT = `<svg viewBox="-60 -118 120 124" aria-hidden="true" focusable="false"><path d="M-26 -62C-52 -48 -56 -30 -56 -12L-38 -8C-38 -20 -34 -30 -30 -36C-34 -20 -38 -6 -38 2C-16 8 16 8 38 2C38 -6 34 -20 30 -36C34 -30 38 -20 38 -8L56 -12C56 -30 52 -48 26 -62C34 -72 34 -90 24 -100C16 -108 6 -110 4 -116C-2 -108 -18 -108 -26 -96C-34 -84 -32 -70 -26 -62Z" fill="currentColor" stroke="var(--ink)" stroke-width="6" stroke-linejoin="round"/><ellipse cx="1" cy="-80" rx="15" ry="16" fill="var(--ink)"/><path d="M0 -56V4M-20 -14H-10M10 -14H20" stroke="var(--ink)" stroke-width="5" fill="none"/></svg>`;

export const BOW = `<svg viewBox="-70 -46 140 92" aria-hidden="true" focusable="false"><path d="${bowShape}" fill="var(--red)" stroke="var(--red)" stroke-width="6" stroke-linejoin="round"/><circle r="11" fill="var(--red-dark)"/></svg>`;

/** Hangs down beside the menu. Stretched to the height of the page. */
export const RAIL = `<svg class="rail" viewBox="0 0 20 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path vector-effect="non-scaling-stroke" d="M10 0C14 90 5 170 9 260S15 420 10 520S5 700 11 790S9 930 10 1000"/></svg>`;

/** One pale tone at the foot of the menu sheet. */
export const TOWN = `<svg class="town" viewBox="0 0 900 400" aria-hidden="true" focusable="false"><g fill="currentColor"><path d="M0 400V346L70 340L76 306L170 294L178 344L226 340V400ZM610 400V350L640 322L742 334L748 366L900 352V400Z"/><path d="M196 400V286L180 282L272 240L372 270L366 286L360 400ZM372 400V312L356 308L442 252L582 286L574 304L568 400ZM578 400V278L564 272L588 250L722 266L718 284L706 284V400Z"/><path d="M474 262L490 96H506L496 262ZM628 262L612 96H598L608 262ZM492 224L614 146L610 134L488 212ZM476 100V28C508 14 594 14 626 28V100ZM466 26L552 -20L636 26Z"/><path d="M116 296V120H124V296ZM86 140h68v7h-68zM94 158h52v7h-52zM800 356V196H808V356ZM772 214h64v7h-64z"/></g><path d="M154 143C300 190 420 170 492 120M610 120C690 200 740 214 772 217" fill="none" stroke="currentColor" stroke-width="3"/><g fill="var(--paper)"><path d="M222 310h26v28h-26zM312 326h30v74h-30zM404 330h34v28h-34zM492 338h34v62h-34zM602 300h28v24h-28zM656 300h28v24h-28z"/></g></svg>`;

const slats = (x: number, y: number, w: number, h: number, n: number): string => Array.from({ length: n }, (_, i) => `M${(x + (w * (i + 1)) / (n + 1)).toFixed(1)} ${y}v${h}`).join('');
const windows = (x: number, y: number, w: number, h: number, nx: number, ny: number, gx: number, gy: number): string => {
  let s = '';
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) s += `M${x + i * (w + gx)} ${y + j * (h + gy)}h${w}v${h}h${-w}z`;
  return s;
};

const CLIMB = 'M246 1000C262 930 150 900 196 842C250 780 470 850 520 780C566 712 330 700 336 636C344 570 610 640 624 560C634 500 420 520 410 458C402 402 590 430 590 372C590 318 440 330 446 276C452 226 566 250 580 200C596 146 690 150 772 118';
const CLIMB_FRONT: [number, number, number, number][] = [[120, 800, 240, 220], [325, 575, 330, 172], [400, 440, 113, 92], [440, 380, 75, 60], [436, 262, 80, 76], [430, 90, 400, 158]];
/** The loading sheet: everything the tower is made of, printed in one ink. The string is drawn as the game loads. */
export const TOWER = `<svg class="tower" viewBox="0 0 900 1000" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
<defs><mask id="tw-front" maskUnits="userSpaceOnUse" x="0" y="0" width="900" height="1000">${CLIMB_FRONT.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>`).join('')}</mask></defs>
<circle cx="560" cy="430" r="290" fill="var(--paper-2)"/>
<g fill="var(--paper)"><path d="M250 372h250v16h-250zM310 404h300v12h-300zM600 560h270v15h-270zM560 590h190v11h-190zM620 300h180v12h-180z"/></g>
<path class="string climb" pathLength="1" d="${CLIMB}"/>
<g fill="var(--ink)" stroke="var(--paper)" stroke-width="5" paint-order="stroke">
<path d="M0 1000V962L60 958L64 930L150 918L156 960L210 962V1000ZM640 1000V948L664 930L760 940L764 968L900 962V1000Z"/>
<path d="M176 1000V884L160 880L250 838L352 868L346 882L340 1000ZM352 1000V912L336 908L420 852L560 884L552 902L546 1000ZM556 1000V874L542 868L566 846L700 862L696 880L684 880V1000Z"/>
<path d="M470 862L486 748H500L490 862ZM604 862L588 748H574L584 862ZM488 830L590 772L586 762L484 820ZM470 754V690H604V754Z"/>
<path d="M286 700L300 610C302 600 310 594 322 596L596 634C608 636 614 644 612 654L600 742Z"/><circle cx="338" cy="716" r="16"/><circle cx="378" cy="722" r="16"/><circle cx="512" cy="740" r="16"/><circle cx="552" cy="746" r="16"/>
<path d="M430 622L416 452L506 444L520 632Z"/>
<path d="M514 590V470L506 462L560 420L618 462L608 470V604Z"/><path d="M612 468H768V482H700L626 540L618 532L680 482H612Z"/>
<path d="M446 446V430H456V346L450 340C452 316 474 306 480 306S508 316 510 340L504 346V430H514V440Z"/>
<path d="M524 424V410H534V330H524V318H594V330H584V410H594V424Z"/><path d="M534 318C528 300 540 296 548 288C536 270 540 244 562 242C584 242 590 266 578 286C586 294 598 298 590 318Z"/>
</g>
<g fill="none" stroke="var(--ink)" stroke-width="5"><circle cx="690" cy="330" r="74"/><circle cx="690" cy="330" r="56" stroke-width="3"/><path d="M690 256V404M616 330H764M638 278L742 382M742 278L638 382" stroke-width="3"/><path d="M690 330L652 468M690 330L734 468" stroke-width="7"/><path d="M470 306L474 214M496 306L494 214M472 290h24M472 270h23M473 250h22M473 230h21" stroke-width="4"/></g>
<g fill="var(--ink)">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const r = (a * Math.PI) / 180; return `<path d="M-9 0h18v14h-18z" transform="translate(${(690 + Math.cos(r) * 74).toFixed(0)} ${(330 + Math.sin(r) * 74).toFixed(0)})"/>`; }).join('')}
<path d="M424 156h118v10h-118zM432 168h102c0 26 -14 36 -32 36h-38c-18 0 -32 -10 -32 -36zM456 204h10l-4 11h-8zM500 204h10l2 11h-8z"/></g>
<g fill="var(--paper)"><path d="${windows(200, 906, 26, 28, 2, 1, 34, 0)}M290 924h30v76h-30zM382 930h34v28h-34zM470 936h34v64h-34zM580 900h28v24h-28zM636 900h28v24h-28z"/>
<path transform="rotate(7.9 322 596)" d="${windows(324, 616, 28, 28, 6, 1, 14, 0)}"/><path d="M532 488h22v28h-22zM572 488h22v28h-22zM532 536h22v28h-22zM570 540h24v60h-24z"/><circle cx="480" cy="340" r="17"/><path d="M470 370h20v48h-20z"/></g>
<g stroke="var(--paper)" stroke-width="3" fill="none"><path d="${slats(430, 456, 78, 160, 6)}" transform="rotate(-4 468 540)"/><path d="M474 736h126M200 872L334 866M390 890L540 892"/><path d="M480 340v-11M480 340l8 5" stroke="var(--ink)"/><path d="M480 370v34" stroke="var(--ink)"/><circle cx="480" cy="406" r="4" stroke="var(--ink)"/><path d="M548 334v72M559 334v72M570 334v72"/></g>
<g mask="url(#tw-front)"><path class="string halo climb" pathLength="1" d="${CLIMB}"/><path class="string climb" pathLength="1" d="${CLIMB}"/></g>
<g transform="translate(794 104) rotate(28) scale(.34)">${KITE}<path d="M0 250C60 330 -70 400 10 500S-30 640 20 700" fill="none" class="string"/><g fill="var(--red)">${bows([[8, 350, 12], [-8, 480, -20], [4, 610, 14]])}</g></g></svg>`;
