/**
 * Szenen für die Gespräche mit der lokalen KI: Rolle, Ziele, Startsatz, Wörter und Sätze zum Vorher-Lernen.
 * Nur Daten – die Gesprächslogik steht in chat.ts. Neue Texte hier brauchen Aufnahmen: `npm run audio`.
 */
import type { SpeechVoice } from '../speech/clip'
import type { Word } from './koreanContent'

export interface ChatLine {
  ko: string
  de: string
}

export interface SceneGoal {
  text: string
  /** Erfüllt, sobald eine koreanische Nachricht des Nutzers darauf passt */
  match: RegExp
}

export interface Scene {
  id: string
  title: string
  emoji: string
  /** Wer dir gegenübersteht (für die Oberfläche) */
  who: string
  /** Rolle in der Anweisung an die KI */
  role: string
  voice: SpeechVoice
  start: ChatLine
  goals: SceneGoal[]
  words: Word[]
  /** Sätze für dich: Lernkarten, die ersten drei sind auch die ersten Vorschläge */
  phrases: ChatLine[]
  /** Beispielsätze der KI-Rolle (Anweisung) */
  examples: string[]
  /** Springt ein, wenn die KI auch im zweiten Anlauf nichts Brauchbares liefert */
  fallback: ChatLine
}

const w = (ko: string, rom: string, de: string): Word => ({ ko, rom, de })
const l = (ko: string, de: string): ChatLine => ({ ko, de })
const goal = (text: string, match: RegExp): SceneGoal => ({ text, match })
const THANKS = goal('Bedanke oder verabschiede dich', /감사|고마|고맙|안녕히/)

export const SCENES: Scene[] = [
  {
    id: 'cafe',
    title: 'Im Café',
    emoji: '☕',
    who: 'Bedienung',
    role: 'Du arbeitest in einem Café in Seoul und bedienst den Nutzer.',
    voice: 'w',
    start: l('안녕하세요! 뭐 드릴까요?', 'Hallo! Was darf es sein?'),
    goals: [goal('Bestelle etwas', /주세요|주실래요|주시겠어요|할게요/), goal('Frag nach dem Preis', /얼마/), THANKS],
    words: [w('커피', 'keopi', 'Kaffee'), w('차', 'cha', 'Tee'), w('케이크', 'keikeu', 'Kuchen'), w('메뉴', 'menyu', 'Speisekarte'), w('물', 'mul', 'Wasser')],
    phrases: [l('커피 주세요.', 'Einen Kaffee, bitte.'), l('케이크 있어요?', 'Haben Sie Kuchen?'), l('얼마예요?', 'Was kostet das?'), l('감사합니다.', 'Vielen Dank.')],
    examples: ['커피 드릴까요?', '네, 잠시만요.', '여기 있어요.', '오천 원이에요.'],
    fallback: l('네! 더 필요하신 거 있으세요?', 'Ja! Brauchen Sie noch etwas?'),
  },
  {
    id: 'markt',
    title: 'Auf dem Markt',
    emoji: '🍎',
    who: 'Verkäufer',
    role: 'Du verkaufst Obst, Gemüse und Mützen auf einem Markt.',
    voice: 'm',
    start: l('어서 오세요! 뭐 찾으세요?', 'Willkommen! Was suchen Sie?'),
    goals: [goal('Frag, ob es etwas gibt', /있어요|있나요|찾아요|찾고/), goal('Frag nach dem Preis', /얼마/), goal('Kaufe etwas', /주세요|살게요|사고 싶어요/)],
    words: [w('사과', 'sagwa', 'Apfel'), w('과일', 'gwail', 'Obst'), w('모자', 'moja', 'Mütze'), w('이거', 'igeo', 'das hier'), w('두 개', 'du gae', 'zwei Stück')],
    phrases: [l('사과 있어요?', 'Haben Sie Äpfel?'), l('이거 얼마예요?', 'Was kostet das hier?'), l('두 개 주세요.', 'Zwei Stück, bitte.'), l('너무 비싸요.', 'Das ist zu teuer.'), l('좀 깎아 주세요.', 'Machen Sie es bitte etwas billiger.')],
    examples: ['이 사과는 맛있어요.', '세 개에 오천 원이에요.', '모자도 있어요.', '또 오세요!'],
    fallback: l('네! 더 필요하신 거 있으세요?', 'Ja! Brauchen Sie noch etwas?'),
  },
  {
    id: 'weg',
    title: 'Nach dem Weg fragen',
    emoji: '🗺️',
    who: 'Passantin',
    role: 'Du bist eine freundliche Person auf der Straße in Seoul und hilfst dem Nutzer, den Weg zu finden.',
    voice: 'w',
    start: l('안녕하세요. 도와드릴까요?', 'Hallo. Kann ich Ihnen helfen?'),
    goals: [goal('Frag, wo etwas ist', /어디/), goal('Frag, ob es weit ist oder wie du hinkommst', /멀어요|멀리|가까|어떻게|버스|지하철|택시/), THANKS],
    words: [w('역', 'yeok', 'Bahnhof'), w('화장실', 'hwajangsil', 'Toilette'), w('버스', 'beoseu', 'Bus'), w('왼쪽', 'oenjjok', 'links'), w('오른쪽', 'oreunjjok', 'rechts')],
    phrases: [l('역이 어디예요?', 'Wo ist der Bahnhof?'), l('화장실이 어디예요?', 'Wo ist die Toilette?'), l('여기에서 멀어요?', 'Ist es weit von hier?'), l('다시 한번 말씀해 주세요.', 'Sagen Sie es bitte noch einmal.'), l('감사합니다.', 'Vielen Dank.')],
    examples: ['역은 저기에 있어요.', '왼쪽으로 가세요.', '네, 가까워요.', '버스를 타세요.'],
    fallback: l('네. 어디에 가고 싶어요?', 'Ja. Wohin möchten Sie?'),
  },
  {
    id: 'kennenlernen',
    title: 'Kennenlernen',
    emoji: '👋',
    who: 'Jisu',
    role: 'Du heißt 지수, wohnst in Seoul und lernst den Nutzer gerade kennen.',
    voice: 'w',
    start: l('안녕하세요! 저는 지수예요. 이름이 뭐예요?', 'Hallo! Ich bin Jisu. Wie heißt du?'),
    goals: [goal('Stell dich vor', /저는.+(이에요|예요|입니다)|이름은|만나서/), goal('Erzähl, woher du kommst', /왔어요|살아요|(독일|오스트리아|스위스) 사람/), goal('Sprich darüber, was ihr mögt', /좋아/)],
    words: [w('이름', 'ireum', 'Name'), w('독일', 'dogil', 'Deutschland'), w('사람', 'saram', 'Mensch, Person'), w('드라마', 'deurama', 'Drama, Serie'), w('영화', 'yeonghwa', 'Film')],
    phrases: [l('만나서 반가워요.', 'Schön, dich kennenzulernen.'), l('저는 독일에서 왔어요.', 'Ich komme aus Deutschland.'), l('저는 드라마를 좋아해요.', 'Ich mag Dramen.'), l('지수 씨는 뭐 좋아해요?', 'Was magst du, Jisu?')],
    examples: ['반가워요!', '저는 서울에 살아요.', '어디에서 왔어요?', '저도 영화를 좋아해요.'],
    fallback: l('아, 그래요? 취미가 뭐예요?', 'Ach, wirklich? Was ist dein Hobby?'),
  },
  {
    id: 'date',
    title: 'Ein Date ausmachen',
    emoji: '💕',
    who: 'Minjun',
    role: 'Du heißt 민준. Du magst den Nutzer und ihr verabredet euch für ein erstes Treffen.',
    voice: 'm',
    start: l('안녕하세요! 주말에 시간 있어요?', 'Hallo! Hast du am Wochenende Zeit?'),
    goals: [goal('Sag, wann du Zeit hast', /시간(이)? 있어요|주말|요일|오늘|내일/), goal('Schlag etwas vor', /까요|갈래요|볼래요|먹을래요|어때요/), goal('Macht Uhrzeit oder Treffpunkt aus', /몇 시|시에|에서 만나|에서 봐|어디에서|어디서/)],
    words: [w('주말', 'jumal', 'Wochenende'), w('토요일', 'toyoil', 'Samstag'), w('시간', 'sigan', 'Zeit'), w('카페', 'kape', 'Café'), w('같이', 'gachi', 'zusammen')],
    phrases: [l('네, 시간 있어요.', 'Ja, ich habe Zeit.'), l('토요일은 어때요?', 'Wie wäre es am Samstag?'), l('같이 영화 볼까요?', 'Wollen wir zusammen einen Film schauen?'), l('몇 시에 만날까요?', 'Um wie viel Uhr treffen wir uns?'), l('카페에서 만나요.', 'Treffen wir uns im Café.')],
    examples: ['토요일은 어때요?', '같이 영화 볼까요?', '좋아요! 몇 시에 만날까요?', '카페에서 만나요.'],
    fallback: l('좋아요! 우리 언제 만날까요?', 'Gut! Wann treffen wir uns?'),
  },
  {
    id: 'wetter',
    title: 'Übers Wetter plaudern',
    emoji: '🌦️',
    who: 'Nachbar',
    role: 'Du bist ein Nachbar und plauderst mit dem Nutzer über Wetter und Pläne.',
    voice: 'm',
    start: l('안녕하세요! 오늘 날씨가 어때요?', 'Hallo! Wie ist das Wetter heute?'),
    goals: [goal('Sag, wie das Wetter ist', /추워|더워|좋아요|시원|따뜻|흐려|맑아|비가 와|눈이 와/), goal('Sprich über Regen, Schnee oder einen Schirm', /우산|비가|비 와|눈이|눈 와/), goal('Frag nach Plänen', /뭐 해요|뭐 할|뭐 하|내일|주말/)],
    words: [w('날씨', 'nalssi', 'Wetter'), w('비', 'bi', 'Regen'), w('우산', 'usan', 'Regenschirm'), w('추워요', 'chuwoyo', 'es ist kalt'), w('더워요', 'deowoyo', 'es ist heiß')],
    phrases: [l('오늘은 추워요.', 'Heute ist es kalt.'), l('날씨가 좋아요.', 'Das Wetter ist schön.'), l('비가 와요.', 'Es regnet.'), l('저는 우산이 없어요.', 'Ich habe keinen Schirm.'), l('내일 뭐 해요?', 'Was machen Sie morgen?')],
    examples: ['오늘은 추워요.', '비가 와요.', '우산 있어요?', '집에서 쉬어요.'],
    fallback: l('아, 그래요? 내일은 뭐 해요?', 'Ach, wirklich? Was machen Sie morgen?'),
  },
  {
    id: 'zuhause',
    title: 'Abends zu Hause',
    emoji: '🏠',
    who: 'Mitbewohnerin',
    role: 'Du wohnst mit dem Nutzer zusammen und ihr redet abends zu Hause.',
    voice: 'w',
    start: l('왔어요? 오늘 어땠어요?', 'Bist du da? Wie war dein Tag?'),
    goals: [goal('Erzähl, wie dein Tag war', /피곤|좋았|힘들|재미|바빴|괜찮/), goal('Sprich übers Essen', /먹|배고|밥|라면|요리/), goal('Bedanke dich', /감사|고마|고맙/)],
    words: [w('밥', 'bap', 'Reis, Essen'), w('라면', 'ramyeon', 'Nudelsuppe'), w('방', 'bang', 'Zimmer'), w('오늘', 'oneul', 'heute'), w('배고파요', 'baegopayo', 'ich habe Hunger')],
    phrases: [l('오늘 피곤해요.', 'Ich bin heute müde.'), l('좋았어요!', 'Er war gut!'), l('배고파요.', 'Ich habe Hunger.'), l('같이 밥 먹어요.', 'Lass uns zusammen essen.'), l('고마워요.', 'Danke.')],
    examples: ['배고파요?', '같이 밥 먹어요.', '저는 방에 있어요.', '제가 요리할게요.'],
    fallback: l('그래요? 우리 같이 저녁 먹을까요?', 'Ach so? Wollen wir zusammen zu Abend essen?'),
  },
  {
    id: 'winter',
    title: 'Auf dem Weihnachtsmarkt',
    emoji: '❄️',
    who: 'Begleitung',
    role: 'Du bist mit dem Nutzer im Winter auf einem Weihnachtsmarkt in Seoul.',
    voice: 'm',
    start: l('와, 눈이 와요! 추워요?', 'Oh, es schneit! Ist dir kalt?'),
    goals: [goal('Sag, ob dir kalt ist', /추워|차가|괜찮|따뜻해/), goal('Schlag etwas zu trinken oder zu essen vor', /마실|마셔|마시|먹을|먹어/), goal('Sprich über Fotos oder Geschenke', /사진|선물/)],
    words: [w('눈', 'nun', 'Schnee'), w('손', 'son', 'Hand'), w('선물', 'seonmul', 'Geschenk'), w('사진', 'sajin', 'Foto'), w('따뜻한 차', 'ttatteutan cha', 'heißer Tee')],
    phrases: [l('네, 너무 추워요.', 'Ja, mir ist sehr kalt.'), l('아니요, 괜찮아요.', 'Nein, alles gut.'), l('손이 차가워요.', 'Meine Hände sind kalt.'), l('따뜻한 차 마실까요?', 'Wollen wir einen heißen Tee trinken?'), l('같이 사진 찍어요!', 'Lass uns zusammen ein Foto machen!')],
    examples: ['손이 차가워요.', '따뜻한 차 마실까요?', '이거 선물이에요.', '사진 찍어요!'],
    fallback: l('네! 우리 따뜻한 거 마실까요?', 'Ja! Wollen wir etwas Warmes trinken?'),
  },
]
