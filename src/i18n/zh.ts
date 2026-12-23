import type { Reason } from '../domain/explain.ts'
import { formatPoints, formatScore } from '../domain/rubric.ts'
import { clockParts, DAY_MINUTES, weekday } from '../domain/time.ts'
import { type Catalog, en } from './en.ts'

const DAY_NAMES = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'] as const

const { number } = en
const day = (value: number): string => DAY_NAMES[weekday(value)] ?? DAY_NAMES[0]

/** Chinese names the part of the day instead of saying AM or PM. The hours match the Unicode locale data. */
function partOfDay(hour: number): string {
  if (hour < 5) return '凌晨'
  if (hour < 8) return '早上'
  if (hour < 12) return '上午'
  if (hour < 13) return '中午'
  return hour < 19 ? '下午' : '晚上'
}
/** The hour as people say it: 0 after midnight, 12 at noon. */
const hourOf = ({ hour, hour12 }: ReturnType<typeof clockParts>) => (hour === 0 ? 0 : hour12)

/** 上午8:45 */
function time(minute: number): string {
  const clock = clockParts(minute)
  return `${partOfDay(clock.hour)}${hourOf(clock)}:${clock.minutes}`
}
/** 上午9点 on the hour, 上午8:45 otherwise. */
const timeShort = (minute: number) => time(minute).replace(/:00$/, '点')

/** 上午8:45到9:15. The second part of the day is named only when it changes. */
function range(from: number, to: number): string {
  const end = clockParts(to)
  const same = partOfDay(clockParts(from).hour) === partOfDay(end.hour) && to - from < DAY_MINUTES / 2
  return `${time(from)}到${same ? `${hourOf(end)}:${end.minutes}` : time(to)}`
}

function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest} 分钟`
  return rest ? `${hours} 小时 ${rest} 分钟` : `${hours} 小时`
}

/** 09、13 和 14 */
const list = (items: readonly string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join('、')} 和 ${items.at(-1) ?? ''}`

function reason(why: Reason): string {
  switch (why.kind) {
    case 'work-overlap':
      return `这次跑步有 ${number(why.minutes)} 分钟落在${why.days.map(day).join('和')}的上班时间里。`
    case 'no-work-day':
      return `${day(why.day)}不上班，所以不会冲突。`
    case 'ends-as-work-starts':
      return '跑步在上午9点结束，正好是上班的时候。这样仍然合适。'
    case 'starts-as-work-ends':
      return '跑步在下午5点开始，正好是下班的时候。这样仍然合适。'
    case 'outside-work':
      return '整次跑步都在周一到周五的上班时间之外。'
    case 'night-overlap':
      return `这次跑步有 ${number(why.minutes)} 分钟落在晚上11点到早上5点之间。`
    case 'ends-as-night-starts':
      return '跑步在晚上11点结束，正好是深夜时段开始的时候。这样不会扣分。'
    case 'starts-as-night-ends':
      return '跑步在早上5点开始，正好是深夜时段结束的时候。这样不会扣分。'
    case 'outside-night':
      return '跑步没有任何部分落在晚上11点到早上5点之间。'
    case 'early-5k':
      return '示例计划要求在第 4 周之前跑 5 公里或更远。'
    case 'no-early-5k':
      return '第 4 周之前没有 5 公里或更远的跑步。'
  }
}

function effect(weight: number, points: number): string {
  if (weight < 0) return points < 0 ? `扣 ${Math.abs(points)} 分` : '不扣分'
  return points > 0 ? `得到全部 ${weight} 分` : `满分 ${weight} 分，得 0 分`
}

const LOCATION_AND_TIME = '请写明每次锻炼的地点和时间'
const WORK_HOURS = '我周一到周五上午9:00到下午5:00上班，所以锻炼必须安排在这段时间之外。'
const FROM_SCRATCH = '我已经五年没有做过任何有氧运动，所以要从零开始。'

export const zh: Catalog = {
  tie: (text) =>
    text.replace(/(\d) (?=[公分小周步天条项个次英行字])/g, '$1\u00A0').replace(/(第|规则) (?=\d)/g, '$1\u00A0'),

  day,
  dayShort: (value) => day(value).replace('星期', '周'),
  number,
  time,
  timeShort,
  range,
  slot: (from, to, startDay) =>
    to >= DAY_MINUTES ? `${time(from)}到${day(startDay + 1)}${time(to)}` : range(from, to),
  duration,
  minutes: (count) => `${number(count)} 分钟`,
  decisions: (count) => `${number(count)} 个判定`,
  notes: (count) => `${number(count)} 条笔记`,
  decimal: en.decimal,
  quoted: (text) => `“${text}”`,

  meta: {
    title: '5K Rubric Lab：上午8:45开始跑步，会有什么变化？',
    description:
      '同样在上午8:45跑步，星期一得 485 分，星期六得 545 分。看看 14 条清楚的规则怎样取代 AI 生成的清单，并查清每一分的来历。',
    shareTitle: '上午8:45开始跑步，会有什么变化？',
    shareDescription: '同样一次跑步，星期一得 485 分，星期六得 545 分。每一分都能追溯到跑者的请求。',
    imageAlt: '时间轴上是星期一上午8:45到9:15的跑步。最后 15 分钟落在上班时间里，得分 485，满分 545。',
    noScript: '更改跑步设置和记录评分需要 JavaScript。下面的示例和完整对照不需要它也能看。',
  },

  translated: { note: '跑者的请求原本是用英文写的，上面是译文。', show: '查看英文原文' },

  header: {
    skip: '跳到正文',
    steps: '五个步骤',
    language: '语言',
    languages: { en: '英语', zh: '简体中文', hi: '印地语', es: '西班牙语' },
  },

  step: (current, total) => `第 ${current} 步，共 ${total} 步`,
  steps: {
    lab: { name: '试跑一次', short: '试跑' },
    compare: { name: '对照评分标准', short: '对照' },
    review: { name: '给计划评分', short: '评分' },
    agreement: { name: '看看是否一致', short: '一致' },
    learned: { name: '我学到了什么', short: '收获' },
  },

  prompt: `我想为 5 公里跑做训练。${FROM_SCRATCH}我希望每周锻炼五天，另外两天休息，在靠近我布鲁克林市中心办公室或公园坡公寓的公园里锻炼。${WORK_HOURS}请制定一份为期四周的锻炼计划。${LOCATION_AND_TIME}，以及我应该做哪些运动。请把计划放在 Excel 电子表格里，做成结构清晰的每日表格。`,

  rules: {
    '01': {
      label: '计划时长',
      draft: '回复提供了一份涵盖四周的锻炼计划。',
      rule: '日程安排正好四周。',
      rationale: '日程太短，跑者要求的训练时间就有一部分没有安排。',
      plain: '计划一共 4 周，不多也不少。',
      vague: '涵盖四周',
      test: '正好四周',
      quote: '请制定一份为期四周的锻炼计划。',
      gap: '六周的计划也涵盖了四周，所以按草稿也可能过关。',
      evidence: '日程的第一行和最后一行，显示从第 1 周到第 4 周，之后没有别的内容。',
      beyond: null,
    },
    '02': {
      label: '5 公里目标',
      draft: '计划旨在帮助用户准备 5 公里跑。',
      rule: '按周安排的跑步日程以一场 5 公里比赛结束。',
      rationale: '我用最后的 5 公里来检验日程是否一步步达到跑者的主要目标。',
      plain: '计划的最后是 5 公里比赛。',
      vague: '旨在帮助用户准备',
      test: '以一场 5 公里比赛结束',
      quote: '我想为 5 公里跑做训练。',
      gap: '计划是不是“旨在帮助”某人做准备，只是个人看法。两位评分人对同一份计划可能意见不同。',
      evidence: '第 4 周列出的最后一次跑步，以及它的距离。',
      beyond: '跑者要求为 5 公里跑做训练。要求最后有一场 5 公里比赛，是我检查计划有没有达到目标的办法。',
    },
    '03': {
      label: '起步水平',
      draft: '计划照顾到了五年没有做过有氧运动的初学者。',
      rule: '第 1 周没有任何一次跑步超过 20 分钟。',
      rationale: '停练五年之后，开头要量力而行。我用时间上限让这一点可以检验。',
      plain: '第 1 周轻松起步，每次跑步都不超过 20 分钟。',
      vague: '照顾到了',
      test: '超过 20 分钟',
      quote: FROM_SCRATCH,
      gap: '草稿没有说怎样才算照顾到初学者，所以任何自称轻松的计划都可能过关。',
      evidence: '第 1 周每次跑步的时长。最长的一次应该是 20 分钟或更短。',
      beyond: '跑者说的是很久没有做有氧运动，并没有提时间限制。20 分钟的上限是我为这次练习做的判断，不是训练建议。',
    },
    '04': {
      label: '锻炼天数',
      draft: '每周正好包含五个锻炼日。',
      rule: '每周正好在五个不同的日子里有锻炼。',
      rationale: '天数不一样，计划仍然能用。一天跑两次只算一天。',
      plain: '每周有 5 天锻炼。',
      vague: '五个锻炼日',
      test: '正好在五个不同的日子',
      quote: '每周锻炼五天',
      gap: '草稿没有说一天锻炼两次该怎么算。修订版数的是天数，不是次数。',
      evidence: '每周有几个不同的锻炼日：5、5、5 和 5。',
      beyond: null,
    },
    '05': {
      label: '休息天数',
      draft: '每周正好包含两个休息日。',
      rule: '每周正好有两天标明是休息日。',
      rationale: '空白的一天可能是漏写了。标上“休息”，日程就清楚了。',
      plain: '每周有 2 天标着“休息”。',
      vague: '正好包含两个休息日',
      test: '正好有两天标明',
      quote: '另外两天休息',
      gap: '空着的一行可能是休息日，也可能是写漏了。草稿只能让评分人去猜。',
      evidence: '每周都有两行标明是休息。',
      beyond: null,
    },
    '06': {
      label: '公园名称',
      draft: '每次锻炼都注明了地点。',
      rule: '每次锻炼都写出一个具体公园的名称。',
      rationale: '只写街区，跑者还得猜该去哪里。',
      plain: '每次锻炼都写出公园的名字。',
      vague: '地点',
      test: '写出一个具体公园的名称',
      quote: LOCATION_AND_TIME,
      gap: '像公园坡（Park Slope）这样的街区也算地点，所以按草稿能过关。',
      evidence: '每一行锻炼里写出的公园，例如展望公园。',
      beyond: null,
    },
    '07': {
      label: '距离远近',
      draft: '每次锻炼都在靠近布鲁克林市中心或公园坡的公园进行。',
      rule: '每个公园都位于或紧邻布鲁克林市中心或公园坡。',
      rationale: '我用公园的边界来定义“靠近”。路越远，计划就越不方便。',
      plain: '公园就在跑者的办公室或家旁边。',
      vague: '靠近',
      test: '位于或紧邻',
      quote: '在靠近我布鲁克林市中心办公室或公园坡公寓的公园里锻炼',
      gap: '草稿重复了“靠近”这个词，却没有说多近才算靠近。',
      evidence: '在地图上核对每个公园。例如，展望公园紧邻公园坡（Park Slope）街区。',
      beyond: '跑者说了“靠近”，但没有给出距离。只要公园挨着其中一个街区就算数，这是我的理解。',
    },
    '08': {
      label: '开始时间',
      draft: '每次锻炼都注明了安排的时间。',
      rule: '每次锻炼都列出开始时间。',
      rationale: '只写“早上”，跑者还得猜锻炼几点开始。',
      plain: '每次锻炼都说明几点开始。',
      vague: '安排的时间',
      test: '开始时间',
      quote: LOCATION_AND_TIME,
      gap: '只写“早上”的计划，也可以说已经给出了时间。写明开始时间，就没有争议了。',
      evidence: '每一行锻炼里的钟点，例如早上6:30。',
      beyond: null,
    },
    '09': {
      label: '上班时间',
      draft: '周一到周五的所有锻炼都完全在上午9:00到下午5:00之外进行。',
      rule: '周一到周五的每次锻炼，最晚上午9点结束，或者最早下午5点开始。',
      rationale: '哪怕只重叠一小会儿，锻炼也会和跑者的工作冲突。',
      plain: '周一到周五的锻炼不占用上班时间。',
      vague: '上午9:00到下午5:00之外',
      test: '最晚上午9点结束，或者最早下午5点开始',
      quote: WORK_HOURS,
      gap: '草稿没有说清楚两头怎么算。修订版允许跑步正好在上午9点结束，或者正好在下午5点开始。',
      evidence: '周一到周五每次锻炼的开始时间，再加上时长。上午8:30开始、持续 30 分钟，上午9点结束，达标。',
      beyond: null,
    },
    '10': {
      label: '运动项目',
      draft: '每次锻炼都注明了要做的运动。',
      rule: '每次锻炼都写出一项运动，例如步行或慢跑。',
      rationale: '初学者需要有具体的活动可以照着做。只写“有氧运动”，还是不知道该做哪一种。',
      plain: '每次锻炼都说明要做什么。',
      vague: '注明了要做的运动',
      test: '写出一项运动',
      quote: '我应该做哪些运动',
      gap: '每天都只写“有氧运动”的计划，也可以说自己注明了运动。',
      evidence: '每一行锻炼里的活动，例如快走或轻松的慢跑。',
      beyond: null,
    },
    '11': {
      label: '每日表格',
      draft: '计划整理成了结构清晰的每日表格。',
      rule: '表格为 28 天中的每一天单独列出一项。',
      rationale: '漏掉一项，日程会更难照着做，但很容易补上。',
      plain: '28 天里的每一天，在表格中都有自己的位置。',
      vague: '结构清晰的每日表格',
      test: '28 天中的每一天',
      quote: '结构清晰的每日表格',
      gap: '只列出锻炼日的表格，看起来也可以是结构清晰的每日表格。',
      evidence: '数一数，一共 28 项，休息日也算在内。',
      beyond: null,
    },
    '12': {
      label: 'Excel 文件',
      draft: '回复用 Excel 电子表格提供了计划。',
      rule: '计划可以作为 Excel 工作簿（.xlsx 或 .xls）打开。',
      rationale: '换成别的格式不方便，但跑者仍然可以使用这份计划。',
      plain: '计划是一个能用 Excel 打开的文件。',
      vague: '用 Excel 电子表格',
      test: '.xlsx 或 .xls',
      quote: 'Excel 电子表格',
      gap: '直接贴出来的表格或 CSV 文件算不算，怎么说都有道理。文件能不能打开，答案只有“是”或“否”。',
      evidence: '文件的扩展名，以及文件能用 Excel 打开。',
      beyond: null,
    },
    '13': {
      label: '深夜时段',
      draft: null,
      rule: '有任何一次锻炼与晚上11点到早上5点这段时间重叠。',
      rationale: '深夜去公园锻炼也许不影响上班，却可能很难照着做。',
      plain: '如果有锻炼安排在深夜，就要扣分。',
      vague: null,
      test: '晚上11点到早上5点',
      quote: WORK_HOURS,
      gap: '草稿里没有一条规则提到深夜，所以半夜跑步也可能混过去。',
      evidence: '所有很晚或很早的锻炼的开始和结束时间。晚上11点结束的跑步不会扣分。',
      beyond: '跑者只排除了上班时间。晚上11点到早上5点这个限制是我加上去的。',
    },
    '14': {
      label: '过早跑 5 公里',
      draft: null,
      rule: '计划要求在第 4 周之前跑 5 公里或更远。',
      rationale: '太早跑 5 公里，会缩短初学者慢慢练到全程的时间。',
      plain: '如果第 4 周之前就跑满 5 公里，就要扣分。',
      vague: null,
      test: '第 4 周之前跑 5 公里或更远',
      quote: FROM_SCRATCH,
      gap: '草稿里没有一条规则提到比赛日之前的距离，所以第 1 周就跑满 5 公里也可能混过去。',
      evidence: '第 1 周到第 3 周最长的一次跑步，以及它的距离。',
      beyond: '跑者从来没有设过距离上限。把第 4 周之前跑 5 公里算作太早，是我为四周计划做的选择。',
    },
  },

  status: { met: '达标', missed: '未达标', clear: '未触发', triggered: '已触发', unreviewed: '未评分' },
  basis: { Prompt: '请求', Judgment: '判断' },
  category: { 'Instruction following': '遵循指令', Reasoning: '推理', Formatting: '格式' },
  presets: {
    weekday: '星期一有冲突',
    weekend: '星期六的同一时间',
    overnight: '星期三深夜',
    early: '第 3 周跑满全程',
    both: '两项扣分都有',
    boundary: '上午9点结束',
    'one-minute': '上午9:01结束',
    'start-of-evening': '下午5点开始',
    'end-of-night': '早上5点开始',
    'cross-midnight': '从星期日跑到星期一',
    combined: '上班时间里过早跑全程',
  },

  reason,
  verdict: {
    '09': '跑步撞上了上班时间。',
    '13': '跑步安排在了深夜。',
    '14': '太早就跑满 5 公里了。',
  },
  fits: '这次跑步时间合适，没有丢分。',

  lab: {
    question: '上午8:45开始跑步，会有什么变化？',
    intro: (rulesCount) =>
      `评分标准就是一份打分规则的清单。AI 曾为一份初学者的 5 公里计划写过一份，我把它改写成了 ${rulesCount} 条清楚的规则。`,
    badLink: '这个链接里的设置无法读取，所以这里显示的是起始示例。',
    bench: '跑步、规则和得分',
    run: '跑步',
    rules: '规则',
    score: '得分',
    scenario: '示例场景',
    assumed: (live, others) =>
      `这次跑步是虚构的。这里只有规则 ${list(live)} 会变化，其余 ${others} 条假定都通过。`,
    days: '跑步的日子和对应的得分',

    settings: '跑步设置',
    day: '星期',
    start: '开始时间',
    length: '时长（分钟）',
    shorter: '缩短一分钟',
    longer: '延长一分钟',
    early: '过早跑 5 公里',
    earlyNote: '计划在第 4 周之前就跑满 5 公里',
    startError: '请输入开始时间，例如上午8:45。',
    lengthError: (min, max) => `请输入 ${number(min)} 到 ${number(max)} 之间的整数分钟。`,
    try: '试一试',
    allCases: (count) => `全部 ${count} 个易错例子`,
    restore: '恢复示例',

    sliderStart: '开始时间',
    sliderLength: '时长',
    startValue: (at, on) => `${on}${at}`,
    lengthValue: (length, end) => `${length}，${end}结束`,
    drag: '拖动色条可以移动跑步时间，拖动它的右边缘可以改变时长。',
    keys: '方向键每次移动一分钟，同时按住 Shift 每次移动 15 分钟。',
    noTimeline: '开始时间和时长填写正确后，时间轴会重新出现。',
    work: { name: '上班时间', short: '上班', hours: '上午9点到下午5点' },
    night: { name: '深夜时段', short: '深夜', hours: '晚上11点到早上5点' },
    noWork: (on) => `${on}不上班`,
    noWorkShort: '不上班',
    insideWork: (length) => `上班时间内 <b>${length}</b>`,
    insideNight: (length) => `深夜时段内 <b>${length}</b>`,

    passing: (passed, total) => `${total} 条中有 ${passed} 条没问题`,
    lamp: (id, label, state, points) => `${id} ${label}：${state}，${points}`,
    seeRule: (id) => `在对照表中查看规则 ${id}`,
    requestSaid: '请求里写着',
    myJudgment: '我的判断',
    why: '为什么有这条规则？',
    closest: (on, at) => `${on}最接近的合适开始时间：<b>${at}</b>`,
    move: '移到这个时间',
    noFit: (on) => `跑这么久，${on}没有合适的开始时间。`,

    noScore: '没有得分',
    fixInput: '请改正开始时间或时长，才能给这次跑步打分。',
    scoreOf: (net, available) => `得分 ${net}，满分 ${available}`,
    of: (available) => `满分 ${available}`,
    outOf: (net, available) => `${net}/${available}`,
    most: '最多能得的分',
    total: '得分',
    copy: '复制链接',
    copied: '链接已复制',
    copiedNote: '链接已复制，里面有星期、开始时间、时长和“过早跑 5 公里”的设置。',
    copyByHand: '这个浏览器不允许自动复制。请从这里复制链接：',
    slide: '导出幻灯片',
    announce: (net, available, reasons) => `得分 ${net}，满分 ${available}。${reasons.join('')}`,
    announceRule: (id, why, points) => `规则 ${id}：${why}${points}。`,
    announceInvalid: '没有得分。请改正开始时间或时长。',
  },
  effect,

  closer: {
    title: '再仔细看看',
    tape: { title: '分数是从哪里来的', line: '每个色块是一条规则。色块越大，分值越高。' },
    week: {
      title: '这一周的每个开始时间',
      line: (length) => `亮绿色的时间适合跑 ${length}，深色的时间会丢分。`,
    },
    cases: {
      title: (count) => `${count} 个容易判错的例子`,
      line: (points) => `多跑一分钟，就可能丢掉 ${points} 分。`,
    },
    words: { title: '词语解释', line: '5K、评分标准和扣分项在这里是什么意思。' },
  },

  words: [
    ['5K', '5 公里的跑步，大约是 3.1 英里。'],
    ['计划', '跑者的日程：什么时候跑、在哪里跑、要做什么。'],
    ['评分标准', '一份打分规则的清单。'],
    ['扣分项', '会扣掉分数的规则。'],
    ['评分人', '检查计划并打分的人。'],
    ['AI', '一种能写出回答的电脑程序。最初的清单就是它写的。'],
  ],

  tape: {
    earnable: '可以得到的分',
    penalties: '扣分项',
    earned: '得到了',
    missed: '没得到',
    clear: '没有扣分',
    applied: '扣了分',
    worth: (points, weight) =>
      weight > 0 ? `${points}/${weight}` : points < 0 ? formatPoints(points) : `0，触发时扣 ${Math.abs(weight)} 分`,
    caption: '每条规则，以及它加上或扣掉的分',
    rule: '规则',
    decision: '判定',
    points: '分数',
    sum: (earned, deducted) => `得到 ${earned} 分，扣掉 ${deducted} 分`,
  },

  week: {
    reading: (open, all) => `${all} 个开始时间中有 <b>${open}</b> 个合适（每分钟算一个）`,
    probe: (on, times, net) => `${on}，${times}：<b>${net}</b>`,
    fits: '合适',
    work: '和上班冲突',
    night: '深夜',
    hint: '在一条跑道上点击或拖动，就能试试那个开始时间。',
    asList: '以列表查看合适的开始时间',
    none: '跑这么久，没有合适的开始时间。',
    at: (at) => at,
    between: (from, to) => `${from}到${to}`,
    join: (parts) => parts.join('，以及'),
  },

  cases: {
    intro: (count) =>
      `这 ${count} 次跑步正好处在规则结果会改变的地方。你的浏览器用同样的规则给每一次打分。载入其中一次，就能在时间轴上看到它。`,
    run: '跑步',
    work: '上班时间',
    night: '深夜时段',
    overlap: '重叠',
    facts: (on, times, length) => `${on}，${times}，${length}`,
    noneLost: '没有丢分',
    score: (net) => `得分 ${net}`,
    load: '载入',
    loaded: '已载入',
    loadName: (title) => `载入：${title}`,
    loadedName: (title) => `已载入：${title}`,
  },

  compare: {
    title: '从模糊的规则到清楚的规则',
    line: '旧规则让人去猜。新规则只问是或否。',
    more: '我把一份清单草稿改成了评分规则，两位评分人可以用它们给同一份训练计划打分。',
    figure: {
      before: 'AI 生成的草稿',
      after: '我的改写',
      passes: '6 周的计划也可能过关。',
      fails: '6 周的计划过不了关。',
    },
    request: '跑者提出了什么要求',
    summary:
      '一位五年没有做有氧运动、现在重新开始的初学者想要四周的 5 公里跑训练，每周锻炼五天、休息两天。要选靠近布鲁克林市中心或公园坡的公园，避开周一到周五上午9点到下午5点的上班时间，并在 Excel 每日表格里列出每次锻炼的时间、地点和运动项目。',
    readRequest: '阅读完整的请求',
    linkRule: (id, label) => `规则 ${id} ${label}`,
    requestNote: '每个突出显示的短语都链接到检查它的规则。',

    view: '对照视图',
    views: { original: '原版', both: '并排', revised: '修订版' },
    show: '显示',
    filters: { all: '全部规则', prompt: '请求中的要求', judgment: '评分人的判断', penalty: '扣分项' },
    showing: (shown, total) => `共 ${total} 条，显示 ${shown} 条`,
    announceShowing: (shown, total) => `共 ${total} 条规则，显示 ${shown} 条。`,
    csv: '评分标准 CSV',
    print: '打印或保存为 PDF',
    sheet: '单页版',
    newTab: '在新标签页中打开',
    openAll: '展开所有详情',
    closeAll: '收起所有详情',

    caption: 'AI 生成的草稿与修订后的规则并排对照。每一行都有一个按钮，可以打开它的详情。',
    check: '检查什么',
    draft: 'AI 生成的草稿',
    left: '哪里没有说清',
    revised: '修订后的规则',
    points: '分值',
    why: '为什么重要',
    details: '详情',
    detailsFor: (id) => `规则 ${id} 的详情`,
    added: '修订时新增',
    noPenalties: 'AI 的草稿没有扣分项。两项都是修订时新增的。',
    sideBySide: '并排显示',

    requestSaid: '请求里写着',
    draftLeft: '草稿哪里没有说清',
    draftMissed: '草稿漏掉了什么',
    evidence: '可以指出的证据',
    beyond: '哪里用到了我的判断',
    category: (name) => `类别：${name}`,
    test: '在时间轴上试试',
    score: '在评分表里打分',

    scoring: '计分方法',
    scoringText:
      '每条加分的规则核实后只加一次分。每个扣分项最多扣一次。AI 的草稿没有设定分值，所以没有得分。',
    promptText: '跑者明确说出的要求。',
    judgmentText:
      '我为了解读请求而做的评分选择。这些界限比跑者说的更进一步，每条规则的详情都写明了哪里不同。',
  },

  review: {
    title: '自己给计划打分',
    line: '打开任何一份 5 公里计划，逐条标记规则，得分会自动加好。',
    more: '这里不会自动评分。除非你下载，否则你的笔记只留在这个标签页里。',
    help: {
      rule: '<b>达标</b>表示“是”。<b>未达标</b>表示“否”。',
      penalty: '<b>已触发</b>表示发生了。<b>未触发</b>表示没有发生。',
      open: '<b>未评分</b>表示你还没有决定。',
    },
    slots: '选择评分表',
    name: (slot) => `评分表 ${slot}`,
    keys: '在一行里，按 <kbd>1</kbd> 和 <kbd>2</kbd> 做判定，按 <kbd>0</kbd> 清除，按 <kbd>E</kbd> 填写证据，按 <kbd>J</kbd> 和 <kbd>K</kbd> 移到别的行。',
    exact: '规则全文',
    legend: (id, label, rule) => `规则 ${id}，${label}：${rule}`,
    evidenceFor: (id) => `规则 ${id} 的证据`,
    evidence: (example) => `证据：${example}`,
    provisional: '暂定',
    complete: '已完成',
    dock: (slot, complete) => `评分表 ${slot}，${complete ? '已完成' : '暂定'}`,
    announce: (slot, net, complete, reviewed, total) =>
      `评分表 ${slot}：${complete ? '' : '目前 '}${net} 分，共 ${total} 条，已评 ${reviewed} 条。`,
    score: (net, available, complete) => `${complete ? '得分' : '目前得分'} ${net}，满分 ${available}`,
    settled: '每条规则都有了判定，所以得分已经确定。',
    range: (low, high) => (low === high ? formatScore(low) : `${formatScore(low)} 到 ${formatScore(high)}`),
    open: (scores) => `最后的得分还可能是 <b>${scores}</b> 之间的任何分数`,
    earned: '得到',
    deducted: '扣掉',
    reviewed: '已评分',
    backed: '有证据',
    count: (part, whole) => `${part}/${whole}`,
    json: '下载 JSON',
    report: '报告',
    load: '载入文件',
    reset: '重置',
    unchanged: (slot) => `评分表 ${slot} 没有改变。`,
    resetAsk: (slot) => `要重置评分表 ${slot} 吗？`,
    replaceAsk: (slot) => `要替换评分表 ${slot} 吗？`,
    clears: (decisions, notes, other) =>
      `这会清除 ${decisions}和 ${notes}。评分表 ${other} 保持不变，你仍然可以在历史记录里撤销。`,
    resetDo: (slot) => `重置评分表 ${slot}`,
    replaceDo: (slot) => `替换评分表 ${slot}`,
    keep: '保留',

    history: '历史记录',
    undo: '撤销',
    redo: '重做',
    noHistory: '每个判定都会记在这里，你可以退回到任何一步。',
    begin: '开始',
    noted: (id, label) => `${id} ${label}：已写下证据`,
    cleared: (id) => `${id} 的证据已清除`,
    decided: (id, label, decision) => `${id} ${label}：${decision}`,
    wasReset: '评分表已重置',
    wasLoaded: '评分文件已载入',
  },

  loadError: (error) => {
    switch (error.kind) {
      case 'too-large':
        return '这个文件太大，不可能是这个页面的评分表。'
      case 'not-json':
        return '这个文件不是有效的 JSON。'
      case 'not-review':
        return '这个文件不是从这个页面下载的评分表。'
      case 'version':
        return '这份评分表是用这个页面的另一个版本保存的。'
      case 'no-rule':
        return '文件里有一行没有规则编号。'
      case 'unknown-rule':
        return `这份评分标准里没有规则 ${error.id}。`
      case 'twice':
        return `规则 ${error.id} 在文件里出现了两次。`
      case 'weight':
        return `规则 ${error.id} 在文件里的分值不一样。`
      case 'status':
        return `文件里规则 ${error.id} 的状态不适用于这条规则。`
      case 'evidence':
        return `规则 ${error.id} 缺少证据栏，或者证据超过了 ${error.limit} 个字符。`
      case 'empty':
        return '这份评分表里没有任何判定或证据。'
    }
  },

  agreement: {
    title: '两个人的看法一致吗？',
    line: '两个人给同一份计划打分，得分可能不一样。这里会显示哪里不一样。',
    figure: { same: '相同', different: '不同' },
    source: '要比较的评分表',
    yours: '你的评分表',
    simulated: '模拟示例',
    notice:
      '<b>模拟。</b>这两份评分表是编出来的，用来展示意见不同时是什么样子。它们不是真实评分人写的，你自己的评分表也没有变化。',
    none: '还没有两边都判定过的规则',
    noneText: (a, b) =>
      `评分表 A 有 ${a}，评分表 B 有 ${b}。两边都判定了同一条规则后，比较才会开始。和别人一起评分？把对方下载的评分表载入到 B。`,
    seeSample: '查看模拟示例',
    fraction: (agreed, shared) => `<b>${agreed}</b>/${shared}`,
    match: (percent) => `两边都判定过的规则中，有 ${percent}% 判定一致。`,
    noGap: '两份评分表给这些规则的总分一样。',
    gap: (points, lower) => `评分表 B 给这些规则的总分${lower ? '低' : '高'} ${points} 分。`,
    allMatch: '两边都判定过的规则，判定全部一致。',
    list: '意见不同的地方',
    impact: (points) => `<b>${points}</b> 分，B 减去 A`,
    noEvidence: '没有写下证据',
    grid: '两份评分表的每个判定，按规则排列',
    pass: '达标或未触发',
    fail: '未达标或已触发',
    disagreement: '意见不同',
    more: '查看背后的数字',
    outcomes: '两边都判定过的规则，按结果分类',
    outcomePass: (slot) => `${slot}：达标或未触发`,
    outcomeFail: (slot) => `${slot}：未达标或已触发`,
    kappa: '科恩 kappa 系数',
    undefined: '无法计算',
    noKappa: '凡是两边都判定过的规则，两份评分表都判在了同一边，所以没有碰巧的一致需要去掉。',
    kappaText:
      '有时候两个人只是碰巧一致。kappa 会去掉碰巧的部分：1 表示完全一致，0 表示不比碰巧更好。如果大多数规则都通过，它就会变低，因为光靠碰巧就能解释大部分的一致。',
    kappaLimit: (shared) =>
      `两边都判定过的规则有 ${shared} 条，所以请把 kappa 看作对这两份评分表的描述。它不能说明评分人有多可靠。`,
    report: '下载一致性报告',
  },
  sampleNotes: {
    a: {
      '01': '列出了第 1 周到第 4 周，后面没有别的内容。',
      '02': '第 4 周的星期日是 5 公里比赛。',
      '03': '第 1 周的每次跑步都是 15 到 20 分钟。',
      '05': '每周的星期一和星期五都写着“休息”。',
      '07': '从布鲁克林市中心走一小段路就到布鲁克林大桥公园。',
      '08': '每一行都有钟点。',
      '11': '28 行。',
      '12': '计划是回复里的一张表格，没有文件。',
      '13': '第 2 周的星期四从晚上10:45跑到11:15。',
      '14': '第 4 周之前最长的一次跑步是 4 公里。',
    },
    b: {
      '02': '最后是第 28 天的 5 公里计时跑。',
      '03': '第 1 周的星期二加上热身是 25 分钟。',
      '06': '每一行都写着展望公园或布鲁克林大桥公园。',
      '07': '布鲁克林大桥公园紧邻布鲁克林高地和 Dumbo，不紧邻布鲁克林市中心。',
      '12': '没有附上 .xlsx 或 .xls 文件。',
      '13': '最晚的开始时间是晚上10:45，在11点之前。',
    },
  },
  lessons: {
    '03': '规则限制的是跑步，不是整次锻炼。评分人 B 把热身也算进去了。',
    '07': '规则要求公园位于街区之内，或者紧邻街区。走一小段路才到，两样都不算。',
    '13': '评分人 B 只检查了开始时间。这次跑步跨过了晚上11点，所以要扣分。',
  },

  learned: {
    title: '我学到了什么',
    line: '要检查整次跑步，不能只看什么时候开始。',
    figure: { start: '只检查开始', whole: '检查整次跑步' },
    lesson:
      '有时候开始时间看起来没问题，锻炼却会一直做到上班时间里。我学会了检查整个时间段，并且把它和“计划有没有列出开始时间”分开打分。这样就更容易指出计划丢分的确切原因。',
    pair: '时间一样，结果不同',
    day: '星期',
    time: '时间',
    result: '结果',
    score: '得分',
    overlap: '与上班时间重叠',
    fits: '时间合适',
    method: '这是怎么做出来的',
    methodText: (available) =>
      `最初的清单是 AI 写的。修订后的规则、分值和界限，是我为这次练习做的选择。演示的得分由你的浏览器用固定的算法算出来，所以同样的设置总会得到同样的分数，满分 ${available}。训练方面的限制是为了让评分标准可以检验，不是医疗建议，也不是教练建议。`,
    by: '5K Rubric Lab，作者 Eric Jokl',
    top: '回到顶部',
  },

  slide: {
    title: '把这个结果导出为幻灯片',
    preview: (summary) => `幻灯片预览。${summary}`,
    size: '幻灯片大小',
    formats: { wide: '幻灯片，16:9', page: '页面，3:2', social: '链接卡片' },
    save: '下载 PNG',
    drawing: '正在绘制…',
    close: '关闭',
    failed: '这个浏览器无法生成图片。请试试小一点的尺寸。',
    label: '5K RUBRIC LAB   /   示例场景',
    question: (at) => `${at}开始跑步，会有什么变化？`,
    when: (on, times) => `${on}，${times}`,
    ofPoints: (available) => `满分 ${available} 分`,
    otherDay: (on) => `同样的跑步放在${on}`,
    note: (live, others) => `只有规则 ${list(live)} 会随着跑步变化，其余 ${others} 条假定都通过。`,
  },

  sheet: {
    actions: '单页版操作',
    back: '返回主页面',
    png: '下载 PNG，2400 × 1600',
    region: '单页评分标准',
    label: 'AI 评估 / 修订后的评分标准',
    title: '初学者 5 公里训练评分标准',
    intro: '每一行只评一次。核实达标就加分，扣分项只有触发时才扣。',
    number: '编号',
    check: '检查什么',
    rule: '评分规则',
    basis: '依据',
    points: '分值',
    judgmentText: '我为了解读请求而做的评分选择。',
    maximum: '最高得分',
    total: (available) => `${available} 分`,
  },

  csv: {
    header: ['编号', '检查什么', '草稿规则', '修订后的规则', '分值', '类型', '依据', '类别', '理由'],
    penalty: '新增扣分项',
    revised: '修订后的规则',
  },

  report: {
    title: (slot) => `5K Rubric Lab：评分表 ${slot}`,
    // The full stop sits outside the bold marks, or Markdown would not close them before a Chinese character.
    state: (complete, reviewed, total) =>
      `**${complete ? '已完成' : '暂定'}**。共 ${total} 条规则，人工评了 ${reviewed} 条。`,
    measure: '项目',
    value: '数值',
    score: (complete) => (complete ? '得分' : '目前得分'),
    range: '可能的范围',
    backed: '有证据的判定',
    decisions: '判定',
    rule: '规则',
    worth: '分值',
    decision: '判定',
    points: '得分',
    evidence: '证据',
    pending: '待定',
    noneNoted: '没有写',
    scoring: (available) =>
      `每条加分的规则核实后只加一次分。每个扣分项最多扣一次。可能的最高得分是 ${available}。`,
    agreementTitle: '5K Rubric Lab：评分表 A 和 B 的一致性',
    simulated: '**模拟示例**。这些判定是为了展示意见不同时的样子而写的，不是真实评分人做的。',
    agreement: '一致性',
    noShared: '没有两边都判定过的规则',
    match: (agreed, shared) => `两边都判定过的规则有 ${shared} 条，其中 ${agreed} 条判定一致`,
    noKappa: '这些判定无法计算',
    gap: '在两边都判定过的规则上的得分差（B 减去 A）',
    limit: '判定这么少，kappa 只能描述这两份评分表，不能估计评分人有多可靠。',
    evidenceOf: (slot) => `证据 ${slot}`,
    delta: '分数，B 减去 A',
    none: '没有。',
  },

  broken: {
    parts: {
      page: '页面停止工作了。',
      lab: '跑步时间轴停止工作了。',
      compare: '对照表停止工作了。',
      review: '评分表停止工作了。',
      agreement: '一致性检查停止工作了。',
    },
    text: '重新加载通常就能修好。页面的其他部分仍然可以用，所以请先下载你想保留的评分表。',
    reload: '重新加载页面',
  },
}
