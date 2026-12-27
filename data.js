/* ============================================================
 * 《教室生存：留堂倒计时》—— 数据与配置
 * 想扩展新角色/新事件：在 CHARACTERS 加人，在 EVENTS 加牌即可。
 * 本文件不操作 DOM，只描述内容；规则执行在 game.js。
 * ============================================================ */

window.GAME_CONFIG = {
  GAME_TITLE: "教室生存：留堂倒计时",
  VERSION: "1.0",
  // 一周 5 天：周一至周四每天 2 节，周五 1 节，共 9 节。
  DAYS: 5,
  PERIODS_BY_DAY: [2, 2, 2, 2, 1],
  WEEKDAY_NAMES: ["周一", "周二", "周三", "周四", "周五"],
  // 每周课时权重：生物 3、英语 4、音乐 2。每节课都按剩余权重重抽，所以总数固定、排列完全随机。
  SUBJECT_WEIGHTS: { biology: 3, english: 4, music: 2 },
  // 英语听写小游戏：每节英语课独立判定一次，概率 0.25；每次从题库不重复抽 2 个词。
  // 每题答对加 2 学力（两题最多 +4），答错不扣分。题库后续可直接往这里加词。
  DICTATION_CHANCE: 0.25,
  DICTATION_WORDS_PER_ROUND: 2,
  DICTATION_STUDY_PER_WORD: 2,
  DICTATION_BANK: [
    { zh: "裂痕朝圣", en: "Riven Pilgrimage" },
    { zh: "哀叹之雨", en: "Lament Rain" },
    { zh: "死亡之域", en: "DREAD AREA" },
    { zh: "灾厄之泣", en: "Cataclysm Cry" },
    { zh: "绝对困境", en: "Abstruse Dilemma" },
    { zh: "凝视深渊", en: "Abyssgazer" },
    { zh: "风暴之怒", en: "Stormy Rage" }
  ],
  SUBJECTS: {
    english: { name: "英语课", boardTitle: "ENGLISH", boardMain: "Present Perfect", boardSub: "have / has + done", boardDoodle: "✎ 黄老师正在写板书…" },
    music: { name: "音乐课", boardTitle: "MUSIC", boardMain: "♪ 音乐鉴赏 ♪", boardSub: "旋律 · 节奏 · 合唱", boardDoodle: "🎹 音乐老师正在弹琴…" },
    biology: { name: "生物课", boardTitle: "BIOLOGY", boardMain: "细胞的生命历程", boardSub: "细胞 · 遗传 · 生态系统", boardDoodle: "🧬 冯老师正在画细胞图…" }
  },
  // 音乐课下课铃一响，音乐老师还会拖堂 3 个回合，每回合 15 秒。
  DETAIN_ROUNDS: 3,
  // 生物课下课后，冯老师有 75% 概率拖堂 2 个回合。每回合回答一道生物题。
  BIO_DETAIN_CHANCE: 0.75,
  BIO_DETAIN_ROUNDS: 2,
  // 生物课上纪律过 60 线时，冯老师会喊全班起立答题。
  STAND_THRESHOLD: 60,
  // 嘉欣催作业、冯老师喊起立的大红字提示，持续 5 秒。
  BIG_SHOUT_MS: 5000,
  DETAIN_WINDOW_MS: 15000,

  // 一节课 = 开场 5s + 5 个行动窗口 × 15s（结果停顿 1.3s，不计入倒计时），合计 ≤ 90s
  INTRO_MS: 5000,
  WINDOW_MS: 15000,
  WINDOW_COUNT: 5,
  RESULT_PAUSE_MS: 1300,

  DISCIPLINE_THRESHOLD: 80,
  PATROL_CHANCE: 0.2,
  PATROL_PER_SUSPICION: 0.05,
  SUSPICION_MAX: 3,
  DISCIPLINE_FALLBACK: 15,
  DISCIPLINE_MIN_AFTER_CLASS: 20,
  MAX_PENDING_BOMBS: 2,

  ATTENDANCE_BONUS: 15,
  BOMB_PENALTY: 20,
  WATCH_PENALTY: 5,
  POPULARITY_DIVISOR: 10,
  PENDING_BOMB_PENALTY: 12,

  // 每节课的固定效果 / 基础动作数值
  AURA_FOCUS_PENALTY: -5,
  STUDY_FOCUS_COST: 5,
  SLACK_FOCUS_GAIN: 10,
  SLACK_DISCIPLINE_COST: 5,
  DISCIPLINE_RECOVER: 35,

  CARD_COST: 10,
  GOLD_RATE: 0.35,
  VOUCHER_EXTRA_MS: 5000,

  // 突发事件抽牌权重：未列出的牌为 1。A02 是艾斯贼的《艾文昊全家之歌》，
  // 基础权重 3（普通牌的 3 倍），纪律 ≥60 时再加 3，让歌声更常出现。
  // 新同学的事件也有独立权重：嘉欣、张艺腾和音乐老师都有自己的戏份。
  EVENT_WEIGHTS: { A02: 3, J01: 3, J02: 2, T01: 3, T02: 2, M02: 4, B01: 2, B02: 2, B03: 2 },
  SINGING_EXTRA_WEIGHT: 3,
  // 录音从 0 秒直接开唱（当前音源已剪去前奏、开头就是人声）。
  // 以后换回带前奏的音频，把这里改成实际的人声起点秒数即可。
  SONG_VOCAL_START: 0,

  INITIAL: {
    focus: 70,
    discipline: 20,
    study: 0,
    allowance: 30,
    affection: { zhang: 20, chen: 20, ai: 20, yiteng: 20, jiaxin: 20 }
  },
  STARTING_ITEMS: { token: [], charm: 0, mouse: 0, homework: 0, voucher: 0, bookmark: 0, candy: 0 },

  GRADES: [
    { grade: "S", min: 140, label: "传说级教室生存大师" },
    { grade: "A", min: 100, label: "高质量校园生活" },
    { grade: "B", min: 65, label: "平安落地" },
    { grade: "C", min: 0, label: "活着下课就算赢" }
  ]
};

/* ------------------------------------------------------------
 * 角色图鉴
 * 主要人物：开始页人物概览、图鉴页签都按 MAIN_CAST 展示。
 * 以后新增角色默认加入 MAIN_CAST；学生角色需要简介、好感条、1–3 场事件、
 * 收藏品，以及 60 好感的「角色故事」和 80 好感的「角色信物故事」。
 * secrets: 好感达到 threshold 时解锁（kind: story / token；item 表示同时获得道具或收藏品）
 * ------------------------------------------------------------ */
window.CHARACTERS = {
  zhang: {
    key: "zhang",
    name: "张哥",
    role: "宿舍邋遢大王",
    emoji: "🐻",
    color: "#ffc9d4",
    tagline: "沐浴露？洗发水？那是什么？",
    bio: "张哥，宿舍公认的邋遢大王。洗澡不用沐浴露和洗发水，一件睡衣能穿一个月不换，桌洞里还藏着兽装尾巴——他还是个不折不扣的福瑞控。",
    mechanics: [
      "邋遢光环：每节课开始，你的专注 −5。",
      "原味风暴：纪律 +8、专注 −5；帮他打掩护可涨好感，但有三成概率被一起点名。",
      "仪容检查 / 桌洞里的尾巴：好感或纪律，总得选一个。"
    ],
    secrets: [
      {
        id: "zhang-60", threshold: 60, kind: "story", title: "张哥的睡衣史",
        excerpt: "那件睡衣的标签洗到看不清了，张哥说它“有感情了”。",
        text: "那件蓝白条纹睡衣，张哥从高一穿到现在：袖口磨出了毛边，领口洗得发白，标签也只剩半截。他说这不是懒，是“衣服认人”——新睡衣硌得慌，只有这件知道他夜里翻过几次身。你偷偷放了瓶洗衣液在他桌上，第二天它原封不动地回来了，旁边压着一张纸条：“兄弟，心意领了，但我的睡衣有它自己的菌群平衡。”你笑得停不下来，一时也不知该夸他讲究，还是该劝他讲点卫生。"
      },
      {
        id: "zhang-80", threshold: 80, kind: "token", title: "原味护身符", item: "charm",
        excerpt: "一枚“开过光”的红绳护身符，闻起来有点像……算了。",
        text: "考试前一天，张哥神神秘秘地把一枚红绳护身符拍在你掌心。符袋上歪歪扭扭绣着“逢考必过”，凑近还能闻到一股说不上来的味道——大概是和那件睡衣一起开过光。他说这是宿舍夜谈会一致通过的决定：全班最靠谱的人，必须配备最高级别的玄学装备。“关键时候捏住它，实在不行就闻一下，保证清醒。”你将信将疑地收进笔袋。后来它真的替你挡过一次纪律处分，代价是全班都回头看了你一眼。"
      }
    ]
  },
  chen: {
    key: "chen",
    name: "陈弘政",
    role: "电脑嘉豪",
    emoji: "💻",
    color: "#bfe3ff",
    tagline: "这不叫 bug，这叫特性。",
    bio: "陈弘政，江湖人称“电脑嘉豪”。最喜欢趁老师转身在教室电脑大屏上展示自己的 vibe coding 技术，还会神秘兮兮地教你在 Claude 上“偷 token”用——当然，游戏里只玩梗，不教真东西。",
    mechanics: [
      "大屏 vibe coding：七成成功，给你下一窗口 +50% 收益，但纪律 +10；三成翻车，纪律 +20。",
      "白嫖小课堂：听完拿“白嫖令牌”，下节课起第一次记笔记学力 +50%；三成概率账号异常。",
      "好感≥60 时，他会在你被回马枪抓住时试着用大屏救你（五成成功）。"
    ],
    secrets: [
      {
        id: "chen-60", threshold: 60, kind: "story", title: "嘉豪的录屏",
        excerpt: "他把全校大屏做成了《课堂摸鱼助手》，结尾还小声说……",
        text: "晚自习前，陈弘政把耳机分你一半，点开了一个名为《课堂摸鱼助手》的录屏。画面里，他写的脚本接管了整座学校的大屏：语文老师的 PPT 上浮出弹幕，食堂菜单后藏着数学公式，连广播体操都被他做成了点击游戏。视频最后，镜头猛地转向他的脸，他压低声音说：“千万别告诉我妈，她以为我晚自习都在刷题。”你正想感叹，他又飞快合上电脑：“素材只给你看，代码嘛——下次教你。”"
      },
      {
        id: "chen-80", threshold: 80, kind: "token", title: "备用鼠标", item: "mouse",
        excerpt: "一只贴满像素贴纸的备用鼠标，底下还压着一张硬核便签。",
        text: "你刚被回马枪抓过，陈弘政就把一只贴满像素贴纸的备用鼠标推到你桌上。鼠标左键已经有点掉漆，底下贴着一张便签：“双击它，就当什么都没发生过。——C.H.Z.”他一本正经地解释，这是“硬件层面的抗压外设”，只要在老师点名时用力双击，就能把紧张双击出门。你问他为什么送你，他别过脸去敲代码：“你那手速浪费了。下次摸鱼前先备份，懂？”从此每次摸鱼前，你都会先捏一捏那只鼠标。"
      }
    ]
  },
  ai: {
    key: "ai",
    name: "艾斯贼",
    role: "米哈游孝子",
    emoji: "🎮",
    color: "#ffe3a3",
    tagline: "再抽一发，就一发。",
    bio: "艾斯贼，米哈游头号孝子。妹妹叫艾斯冯，本人会唱《艾文昊全家之歌》，而且从不挑场合——纪律条越满，他越想唱。",
    mechanics: [
      "上课抽卡：花 10 零花钱跟着抽。三成半出金，下窗口学习/摸鱼 +5；否则专注 −10。",
      "艾斯冯：关键时刻会作为“召唤兽”出现。好感≥60 解锁「艾斯冯的作业本」，帮你免掉一次重点关注。",
      "全场合唱：艾斯贼的拿手好戏，比普通突发事件更容易登场，纪律≥60 时概率还会再提高。跟唱会回专注 +10，但纪律 +30，还有两成概率被回马枪当场抓包、直接埋雷。"
    ],
    secrets: [
      {
        id: "ai-60", threshold: 60, kind: "story", title: "艾斯冯的作业本", item: "homework",
        excerpt: "字迹工整得不像话的英语作业本，最后一页贴着妹妹的便利贴。",
        text: "一本包着粉色书皮的英语作业本被轻轻放在你桌上，字迹工整得像印刷体，连每个字母的弯钩都一模一样。“我哥说，这是全校最不会闯祸的英语作业，借你镇场子。”艾斯贼挠挠头，“艾斯冯听说你总被黄老师记名，非让我把这个带来。”本子最后一页贴着便利贴：“谢谢你在游戏里照顾我哥。他这个人嘴硬，唱歌也难听，但是人很好。”你回头看了眼正在后排摇头晃脑的艾斯贼，突然觉得这对兄妹，好像也没那么让人头疼。"
      },
      {
        id: "ai-80", threshold: 80, kind: "token", title: "全家之歌点歌券", item: "voucher",
        excerpt: "一张从草稿纸上撕下来的手绘点歌券，不退不换，想唱就唱。",
        text: "这大概是你见过最不正式的一张“点歌券”：从草稿纸上撕下的一角，水彩笔写着“《艾文昊全家之歌》任意次数点唱券”，旁边画着一个顶着音响的小人。艾斯贼把它拍在你手里，郑重宣布：“以后只要拿出这张券，不管在教室、食堂还是升旗仪式，我都免费开唱——想听几遍听几遍。”你委婉表示一遍就够，他立刻接话：“那不行，券不退不换！”后来全校都认识了你手上那张皱巴巴的纸。他依然在每一节音乐课、每一个课间，大声唱得跑调又理直气壮。"
      }
    ]
  },
  yiteng: {
    key: "yiteng",
    name: "张艺腾",
    role: "蓝色内裤小说家",
    emoji: "🩲",
    color: "#cfe8ff",
    tagline: "这条蓝色内裤，是我的创作战袍。",
    bio: "张艺腾，上课永远只穿一条标志性的蓝色内裤，怀里还总揣着一本翻到卷边的小说。别人看他是怪人，他觉得自己只是把“灵感”穿在了身上。",
    mechanics: [
      "蓝色内裤与小说：上课只穿蓝色内裤看小说，被老师发现时，看你怎么接招。",
      "把外套借给他、替他引开老师，还是低头继续听课？每一次选择他都会记在心里。",
      "好感达到 60 / 80 会解锁两段只属于他的小故事。"
    ],
    secrets: [
      {
        id: "yiteng-60", threshold: 60, kind: "story", title: "蓝内裤的由来",
        excerpt: "小学运动会的“幸运战袍”，和一位没有截稿日的严肃作家。",
        text: "张艺腾说，那条蓝色内裤是他小学运动会拿接力冠军时的“幸运战袍”。那天他跑最后一棒，接棒时鞋带散了，他是提着鞋冲过终点的。从那以后，每次写到重要章节，他都要穿着它来上课，好像那些字就会自己跑起来。“你不觉得羞耻吗？”你问。他一脸严肃：“羞耻是留给没有截稿日的人的。”说完他翻开那本卷边的小说，把新写的段落指给你看。那页纸的边角，还用铅笔勾了一条歪歪扭扭的小内裤。"
      },
      {
        id: "yiteng-80", threshold: 80, kind: "token", title: "只给你看的书签", item: "bookmark",
        excerpt: "一枚折成小说主角形状的书签，背面写着“献给头号读者”。",
        text: "放学后的教室只剩你们两个人，张艺腾把一枚折成小说主角形状的蓝色书签夹进你的课本。书签背面，一行细小的字写着：“献给头号读者。”他说，这本小说写了三年，主角却一直找不到非去不可的理由。“直到有人愿意听我讲那些没人看懂的段落。”他咳了两声，把脸埋进围巾，“所以结局我还没写——想先听听你的意见。”窗外夕阳把他的耳朵照得通红。你忽然明白，他把最重要的一章留白了，而答案可能比任何结局都更长。"
      }
    ]
  },
  jiaxin: {
    key: "jiaxin",
    name: "嘉欣",
    role: "英语兼生物课代表",
    emoji: "📢",
    color: "#ffd7a8",
    tagline: "交作业啦——！没交的，站起来——！",
    bio: "嘉欣，英语课代表兼生物课代表。嗓门大得像自带扩音器，最大的爱好就是在课间大喊大叫催全班交作业，全班敢怒不敢言。其实她只是怕大家被老师罚。",
    mechanics: [
      "课间狮吼：每个课间都会大喊着催交英语 / 生物作业，全班敢怒不敢言（进入下一节课前专注 −2）。",
      "大喊大叫：上课也可能突然站起来催作业。帮她收、劝她小声，还是一起装聋？",
      "同时当两科课代表，作业永远比别人多一摞。"
    ],
    secrets: [
      {
        id: "jiaxin-60", threshold: 60, kind: "story", title: "喊哑的嗓子",
        excerpt: "两盒见底的润喉糖，和一个“小声收齐作业”的愿望。",
        text: "你一直以为嘉欣天生嗓门大，直到某天放学后看见她一个人坐在空教室里，对着黑板练习用很轻的声音说话。讲台抽屉里，两盒润喉糖已经见了底。她看见你，先是一愣，然后有点不好意思地笑：“不大声点，后排那群人根本不听。英语要交，生物也要交，我上周喊到一半，喉咙像被砂纸磨过。”她顿了顿，把一颗润喉糖塞给你，“别告诉别人啊。其实我也想有一天，只用小声说话，大家就能乖乖把作业交齐。”"
      },
      {
        id: "jiaxin-80", threshold: 80, kind: "token", title: "交作业暗号", item: "candy",
        excerpt: "两下眨眼和一个“OK”，是只属于你的收作业暗号。",
        text: "第二天的英语课，嘉欣抱着一摞作业本走到你桌边，却没有像往常那样喊名字。她弯下腰，飞快地冲你眨了两下眼睛，又用食指比了个小小的“OK”。“以后收作业，你就比这个。”她小声说，“我看见就先收别人的，最后一个收你的。”你逗她：“这不是偏心吗？”她的脸腾地红到耳根：“谁、谁偏心！我是怕你每次找不到作业，害我们班拖后腿！”说完又恢复了大嗓门，“没交作业的——站起来——！”只有转身的那一刻，你看见她悄悄把一张画着 OK 手势的贴纸，贴在了你的作业本上。"
      }
    ]
  },
  music: {
    key: "music",
    teacher: true,
    name: "音乐老师",
    role: "拖堂艺术家",
    emoji: "🎹",
    color: "#d8ccff",
    tagline: "下课铃？那是我的开场白。",
    bio: "音乐老师，校园里传说中的“拖堂艺术家”。只要她的音乐课铃声一响，全班就知道：这个课间不属于自己。她会拖足三个回合，还会随机请一位同学上台分享音乐鉴赏。",
    mechanics: [
      "拖堂三回合：每节音乐课 100% 触发。下课铃只是她的开场白，接下来还有 3 个各 15 秒的拖堂回合，倒计时照样会走。",
      "随机点名分享：每个拖堂回合随机请一位同学（也可能是你）上台分享音乐鉴赏。",
      "音乐课比普通英语课更费神：课间常常不得安宁。纪律条达到 80 同样会在下节课前引来黄老师的留堂。",
      "音乐课会随机出现「听音辨器」随堂小测和「期末汇演选曲」。"
    ],
    secrets: []
  },
  teacher: {
    key: "teacher",
    teacher: true,
    name: "黄老师",
    role: "班主任 · 英语老师",
    emoji: "👩‍🏫",
    color: "#ffe08a",
    tagline: "今天纪律扣了两分，明天中午吃饭前留堂十分钟。",
    bio: "黄老师，英语老师兼班主任。因为有人晚自习讲话，第二天就留堂全班。她不是普通敌人——她就是规则本身。",
    mechanics: [
      "回马枪：每个行动窗口基础 20% 概率触发；你的“怀疑等级”每高一级，概率 +5%。",
      "当场点名：被抓时纪律 +15、专注 −10，并记一次点名。",
      "合本算账：下课纪律 ≥ 80，在次日埋下一颗留堂雷。",
      "连坐：次日第一节课前留堂训话——当天回状态效果减半、零花钱 −5。",
      "减刑：目前没有。好好表现、别让她记名字，就是最好的减刑。"
    ],
    secrets: []
  },
  feng: {
    key: "feng",
    teacher: true,
    name: "冯老师",
    role: "生物老师",
    emoji: "🧬",
    color: "#b9efd8",
    tagline: "纪律过六十，全班起立；答对的人，才有资格坐下。",
    bio: "冯老师，生物老师，也是全校闻名的“起立问答官”。她的课既讲细胞也讲纪律：班级纪律一旦过 60 线，全班先站起来，谁能答对她的生物题，谁才能坐下。下课铃也不是免死金牌——她有 75% 的概率再拖两个回合。",
    mechanics: [
      "起立问答：生物课上纪律达到 60 线时，冯老师立刻让全班起立（开场或每个行动窗口结束时判定）。答对生物题就能坐下（学力 +3 · 专注 +3）；答错则继续站着（专注 −3）。每节生物课最多触发一次。",
      "拖堂两回合：每节生物课下课后，有 75% 概率触发拖堂，持续 2 个回合。",
      "拖堂抢答：拖堂回合中每回合随机抽一道生物题。答对 → 全班坐下（学力 +2 · 专注 +1）；答错或超时 → 全班继续站着（专注 −2）。",
      "每周有 3 节生物课，由冯老师任教；课程日期与节次每局随机，但每周总数固定。"
    ],
    secrets: []
  }
};

/* 开始页人物概览、图鉴页签的显示顺序：五位同学 + 三位老师 */
window.MAIN_CAST = ["zhang", "chen", "ai", "yiteng", "jiaxin", "teacher", "music", "feng"];

/* ------------------------------------------------------------
 * 道具
 * ------------------------------------------------------------ */
window.ITEM_DEFS = {
  token: {
    id: "token", name: "白嫖令牌", icon: "🎫", usable: false,
    desc: "下节课起，第一次“记笔记”的学力 +50%，用后消耗。",
    source: "陈弘政「白嫖小课堂」"
  },
  charm: {
    id: "charm", name: "原味护身符", icon: "🧸", usable: false,
    desc: "自动抵消下一次纪律上涨；但你会小小社死一次（专注 −5）。",
    source: "张哥好感 ≥ 80"
  },
  mouse: {
    id: "mouse", name: "备用鼠标", icon: "🖱️", usable: false,
    desc: "自动抵消下一次被回马枪抓住的惩罚。",
    source: "陈弘政好感 ≥ 80"
  },
  homework: {
    id: "homework", name: "艾斯冯的作业本", icon: "📒", usable: false,
    desc: "一节课被点名 ≥2 次时自动上交，免于被记“重点关注”。",
    source: "艾斯贼好感 ≥ 60"
  },
  voucher: {
    id: "voucher", name: "全家之歌点歌券", icon: "🎤", usable: true,
    desc: "在行动窗口使用：立刻发起一次《艾文昊全家之歌》全场合唱，并延长本窗口 5 秒。",
    source: "艾斯贼好感 ≥ 80"
  },
  bookmark: {
    id: "bookmark", name: "只给你看的书签", icon: "🔖", usable: false, collectible: true,
    desc: "角色信物收藏品：折成小说主角形状的蓝色书签，放在图鉴里珍藏，不参与数值结算。",
    source: "张艺腾好感 ≥ 80"
  },
  candy: {
    id: "candy", name: "交作业暗号卡", icon: "🃏", usable: false, collectible: true,
    desc: "角色信物收藏品：画着“OK”手势的贴纸卡，放在图鉴里珍藏，不参与数值结算。",
    source: "嘉欣好感 ≥ 80"
  }
};

/* ------------------------------------------------------------
 * 基础动作
 * ------------------------------------------------------------ */
window.BASE_ACTIONS = [
  {
    id: "study", label: "记笔记", icon: "✏️",
    hint: "专注 −5 · 学力 +8",
    note: "专注低于 30 时学力减半"
  },
  {
    id: "slack", label: "摸鱼", icon: "🐟",
    hint: "专注 +10 · 纪律 +5",
    note: "有回马枪风险",
    risky: true
  },
  {
    id: "talk", label: "和同桌讲话", icon: "💬",
    hint: "纪律 +12 · 同桌好感 +10",
    note: "有回马枪风险",
    risky: true,
    needsTarget: true
  },
  {
    id: "cover", label: "帮人打掩护", icon: "🛡️",
    hint: "该同学好感 +10 · 本窗口免一次抽查",
    note: "回马枪落空",
    needsTarget: true
  },
  {
    id: "report", label: "举报", icon: "🚨",
    hint: "纪律 −10 · 该同学好感 −15",
    note: "能降雷，但会结仇",
    needsTarget: true
  },
  {
    id: "perform", label: "主动表现", icon: "🙋",
    hint: "学力 +5 · 怀疑等级 −1",
    note: "回答问题时最安全"
  }
];

window.BASE_SUBMENUS = {
  talk: {
    title: "和谁讲话？",
    hint: "纪律 +12 · 对方好感 +10 · 仍要承担回马枪风险"
  },
  cover: {
    title: "帮谁打掩护？",
    hint: "对方好感 +10 · 本窗口回马枪对你无效"
  },
  report: {
    title: "举报谁？",
    hint: "纪律 −10 · 对方好感 −15"
  }
};

/* ------------------------------------------------------------
 * 事件牌
 * choice.resolve(g) 由 game.js 执行，g 是引擎提供的小工具集合：
 *   g.change({focus, discipline, study, allowance, aff:{key:v}})
 *   g.aff(key, value, bubble?)   g.say(who, text)   g.note(text, tone)
 *   g.roll(p)   g.grantBuff("vibe"|"luck")   g.giveItem(id)
 *   g.addBomb(n, reason)   g.markCaught(reason)   g.bump(statKey, n)
 * ------------------------------------------------------------ */
window.EVENTS = {
  /* ---------------- 张哥 ---------------- */
  Z01: {
    id: "Z01", owner: "zhang", icon: "🫧", title: "原味风暴",
    desc: "张哥从桌洞里掏出一瓶空空的“沐浴露”，决定去洗手间冲个澡——但他坚持不用沐浴露和洗发水。风一吹，全班都沉默了。",
    choices: [
      {
        label: "帮他打掩护",
        hint: "张哥好感 +10 · 30% 被牵连点名",
        tone: "good",
        resolve: function (g) {
          g.aff("zhang", 10, "好兄弟，下次我洗澡……还是不用沐浴露。");
          if (g.roll(0.30)) {
            g.change({ focus: -10, discipline: 15 });
            g.markCaught("帮张哥打掩护被一起记名");
            g.say("teacher", "那边两个，站一下。");
            g.note("你帮张哥打掩护，却被黄老师一起盯上了：专注 −10 · 纪律 +15。", "bad");
          } else {
            g.note("你成功帮张哥糊弄过去了，张哥好感 +10。", "good");
          }
        }
      },
      {
        label: "捂住鼻子忍了",
        hint: "专注 −5 · 纪律 +8",
        tone: "neutral",
        resolve: function (g) {
          g.change({ focus: -5, discipline: 8 });
          g.say("zhang", "这味儿多自然啊。");
          g.note("你捂住鼻子硬扛了一整节课：专注 −5 · 纪律 +8。", "bad");
        }
      },
      {
        label: "劝他“用点沐浴露吧”",
        hint: "张哥好感 −3 · 纪律 +4",
        tone: "neutral",
        resolve: function (g) {
          g.change({ discipline: 4 });
          g.aff("zhang", -3, "沐浴露是资本主义的泡泡！");
          g.note("张哥嗓门太大，引来了黄老师的目光：纪律 +4，张哥好感 −3。", "bad");
        }
      }
    ]
  },

  Z02: {
    id: "Z02", owner: "zhang", icon: "🧥", title: "一个月没换的睡衣",
    desc: "黄老师开始仪容检查。张哥那件“一个月没换”的睡衣在人群里格外显眼，而他正低头研究桌洞里的新尾巴。",
    choices: [
      {
        label: "悄悄提醒他",
        hint: "张哥好感 +5 · 专注 −3",
        tone: "good",
        resolve: function (g) {
          g.change({ focus: -3 });
          g.aff("zhang", 5, "张哥慌忙把外套拉链拉到下巴。");
          g.note("你提醒张哥拉好外套，黄老师扫了一眼就过去了。", "good");
        }
      },
      {
        label: "低头装没看见",
        hint: "纪律 +15 · 记一次点名",
        tone: "danger",
        resolve: function (g) {
          g.change({ discipline: 15 });
          g.markCaught("张哥的睡衣被黄老师当场点评");
          g.say("teacher", "张哥，这件睡衣……你穿了多久了？");
          g.note("黄老师当场点评了张哥的睡衣：纪律 +15，你也被算作“没提醒”的一员。", "bad");
        }
      },
      {
        label: "替他解释“这是最新潮牌”",
        hint: "张哥好感 +8 · 一半概率被一起训",
        tone: "good",
        resolve: function (g) {
          g.aff("zhang", 8, "张哥：对，限量款，你不懂。");
          if (g.roll(0.5)) {
            g.change({ discipline: 10 });
            g.markCaught("替张哥的睡衣辩护被一起训");
            g.say("teacher", "什么潮牌？我看是潮得发霉了。你俩都给我坐好。");
            g.note("黄老师根本不吃这套，你也被一起训了：纪律 +10。", "bad");
          } else {
            g.note("黄老师半信半疑地走了。你保住了张哥的睡衣和他 8 点好感。", "good");
          }
        }
      }
    ]
  },

  Z03: {
    id: "Z03", owner: "zhang", icon: "🦊", title: "桌洞里的尾巴",
    desc: "黄老师走到张哥桌边，伸手就要翻桌洞——那里面，一条毛茸茸的兽装尾巴正不安地晃来晃去。张哥用眼神向你求救。",
    choices: [
      {
        label: "帮张哥打掩护",
        hint: "70% 成功：好感 +15 / 30% 被牵连：纪律 +15",
        tone: "good",
        resolve: function (g) {
          if (g.roll(0.70)) {
            g.aff("zhang", 15, "我愿称你为最好的同桌！");
            g.say("player", "老师！这个现在完成时到底怎么用啊？");
            g.note("你举手连问三个英语语法问题，成功把黄老师引开。张哥好感 +15！", "good");
          } else {
            g.change({ focus: -10, discipline: 15 });
            g.markCaught("帮张哥藏尾巴被识破");
            g.aff("zhang", 5, "对不住兄弟，我下次把尾巴藏好……");
            g.say("teacher", "你们两个，下课来办公室。");
            g.note("黄老师根本不吃语法这一套，尾巴还是露出来了：专注 −10 · 纪律 +15。", "bad");
          }
        }
      },
      {
        label: "装作没看见",
        hint: "纪律 +15 · 张哥好感 −10",
        tone: "danger",
        resolve: function (g) {
          g.change({ discipline: 15 });
          g.aff("zhang", -10, "见死不救……我记住你了。");
          g.markCaught("张哥的尾巴暴露了");
          g.say("teacher", "张哥，你桌洞里这是什么毛茸茸的东西？");
          g.note("毛茸茸的尾巴被黄老师当场翻了出来。张哥觉得你不讲义气。", "bad");
        }
      },
      {
        label: "举手举报",
        hint: "纪律 −10 · 张哥好感 −15",
        tone: "good",
        resolve: function (g) {
          g.change({ discipline: -10 });
          g.aff("zhang", -15, "你……你居然！");
          g.say("teacher", "主动反映情况是好的，但同学之间要互助。——张哥，收起来。");
          g.note("你的举报帮班级纪律降了 10 点，但张哥的心碎了一地。", "info");
        }
      }
    ]
  },

  /* ---------------- 陈弘政 ---------------- */
  C01: {
    id: "C01", owner: "chen", icon: "💻", title: "大屏 vibe coding",
    desc: "黄老师转身在黑板上写字的瞬间，陈弘政一把切过教室大屏——上面是他刚用 vibe coding 糊出来的“课堂摸鱼助手”。全班的目光都被吸了过去。",
    choices: [
      {
        label: "加入围观，给他捧场",
        hint: "70%：下窗口收益 +50%·纪律 +10 / 30%：翻车纪律 +20",
        tone: "good",
        resolve: function (g) {
          if (g.roll(0.70)) {
            g.grantBuff("vibe");
            g.change({ discipline: 10 });
            g.aff("chen", 8, "看到没有，这就叫 vibe coding！");
            g.note("大屏上的演示跑通了！全班“哇”声一片，下一窗口收益 +50%，纪律 +10。", "good");
          } else {
            g.change({ discipline: 20, focus: -5 });
            g.aff("chen", 3, "这不是 bug，这是特性……");
            g.say("teacher", "陈弘政！谁让你动大屏的？");
            g.note("大屏“啪”地蓝屏了，黄老师转过身来：纪律 +20 · 专注 −5。", "bad");
          }
        }
      },
      {
        label: "假装没看见，低头记笔记",
        hint: "无事发生 · 不惹事",
        tone: "neutral",
        resolve: function (g) {
          g.note("你不为所动，继续盯着课本。大屏上的热闹和你无关。", "info");
        }
      },
      {
        label: "小声提醒他关掉",
        hint: "陈弘政好感 +3 · 无纪律变化",
        tone: "good",
        resolve: function (g) {
          g.aff("chen", 3, "行吧行吧，你这个人真没意思。");
          g.note("陈弘政嘴上嫌弃，还是乖乖把大屏切了回去。好感 +3。", "good");
        }
      }
    ]
  },

  C02: {
    id: "C02", owner: "chen", icon: "🎫", title: "白嫖 token 小课堂",
    desc: "陈弘政神神秘秘地凑过来：“想不想白嫖一点 token？我有一套独门秘籍。”他掏出一个贴着“不是你的别乱拿”的 U 盘，在你眼前晃了晃。",
    choices: [
      {
        label: "听听他的“白嫖秘籍”",
        hint: "30% 翻车：纪律 +10 / 成功：获得白嫖令牌",
        tone: "good",
        resolve: function (g) {
          if (g.roll(0.30)) {
            g.change({ discipline: 10 });
            if (g.state.affection.chen < 60) {
              g.aff("chen", -3, "咳咳，这波算你的，兄弟。");
              g.note("“账号异常”的提示弹了出来，黄老师循声而来。陈弘政麻利地把锅推给了你：纪律 +10。", "bad");
            } else {
              g.aff("chen", 3, "好兄弟，这锅我背了。");
              g.note("“账号异常”的提示弹了出来。陈弘政主动站起来认了：“是我干的。”纪律 +10。", "bad");
            }
          } else {
            g.giveItem("token");
            g.aff("chen", 5, "低调，低调。");
            g.note("你终于没听懂他的“秘籍”，但白嫖令牌到手了：下节课起，第一次记笔记学力 +50%。", "good");
          }
        }
      },
      {
        label: "不听，让他好好听课",
        hint: "学力 +3 · 陈弘政好感 −2",
        tone: "neutral",
        resolve: function (g) {
          g.change({ study: 3 });
          g.aff("chen", -2, "无趣。");
          g.note("你低头记了两个单词：学力 +3。陈弘政悻悻地把 U 盘收了回去。", "info");
        }
      }
    ]
  },

  /* ---------------- 艾斯贼 ---------------- */
  A01: {
    id: "A01", owner: "ai", icon: "🎴", title: "上课抽卡",
    desc: "艾斯贼把手机藏在课本后面，屏幕上正是新开的卡池。“就一发，”他小声说，“出金了这节课我罩着你。”",
    choices: [
      {
        label: "跟着抽一发（零花钱 −10）",
        hint: "35% 出金：下窗口学习/摸鱼 +5 / 65% 歪了：专注 −10·好感 −5",
        tone: "good",
        disabled: function (g) { return g.state.allowance < 10; },
        disabledHint: "零花钱不足（需要 10）",
        resolve: function (g) {
          if (!g.pay(10)) {
            g.note("零花钱不够了，你只能眼睁睁看着艾斯贼自己抽。", "info");
            return;
          }
          if (g.roll(0.35)) {
            g.grantBuff("luck");
            g.bump("gold", 1);
            g.aff("ai", 8, "出了出了！我就说今天有欧气！");
            g.note("金光一闪！欧气加持：下一窗口学习/摸鱼额外 +5。艾斯贼好感 +8。", "good");
          } else {
            g.change({ focus: -10 });
            g.aff("ai", -5, "……歪了。这一定是卡池的问题。");
            g.bump("miss", 1);
            g.note("歪了。艾斯贼当场消沉，连带着你也听不进去了：专注 −10，好感 −5。", "bad");
          }
        }
      },
      {
        label: "按住他的手机",
        hint: "纪律 −3 · 艾斯贼好感 −3",
        tone: "neutral",
        resolve: function (g) {
          g.change({ discipline: -3 });
          g.aff("ai", -3, "你根本不懂版本答案！");
          g.note("你把他的手机按回桌洞：纪律 −3。艾斯贼敢怒不敢言。", "info");
        }
      }
    ]
  },

  A02: {
    id: "A02", owner: "ai", icon: "🎤", title: "《艾文昊全家之歌》全场合唱",
    desc: "纪律条已经快压不住了，艾斯贼却突然起了个调：“艾——文——昊——”下一秒，半个班条件反射般地跟着唱了起来。讲台上的老师眉头跳了一下。",
    choices: [
      {
        label: "不管了，跟唱！",
        hint: "专注 +10 · 纪律 +30 · 全员好感 +5 / 20% 被当场抓包直接埋雷",
        tone: "danger",
        resolve: function (g) {
          g.change({ focus: 10, discipline: 30, aff: { zhang: 5, chen: 5, ai: 5, yiteng: 5, jiaxin: 5 } });
          if (g.roll(0.20)) {
            g.addBomb(1, "全场合唱被黄老师当场抓包");
            g.say("teacher", "好啊，全班都在唱。明天中午，一个都别想跑。");
            g.note("黄老师正从后门“回马枪”！全场合唱被当场抓包——直接埋下一颗留堂雷！", "bad");
          } else {
            g.say("teacher", "……下课再说。");
            g.note("歌声震天，全班精神为之一振（专注 +10、全员好感 +5），但纪律 +30，黄老师的纪律本快写不下了。", "event");
          }
        }
      },
      {
        label: "按住他，别唱了",
        hint: "艾斯贼好感 −5 · 阻止合唱",
        tone: "neutral",
        resolve: function (g) {
          g.aff("ai", -5, "你根本不懂版本答案！");
          g.note("你一把按住艾斯贼，合唱刚起头就蔫了。艾斯贼好感 −5。", "info");
        }
      },
      {
        label: "装没听见",
        hint: "纪律 +8 · 艾斯贼好感 +2",
        tone: "neutral",
        resolve: function (g) {
          g.change({ discipline: 8 });
          g.aff("ai", 2, "还是你懂我。");
          g.note("你假装没听见，艾斯贼一个人也能唱出合唱的气势：纪律 +8。", "info");
        }
      }
    ]
  },

  J01: {
    id: "J01", owner: "jiaxin", icon: "📢", title: "课间？不，课上大喊大叫",
    desc: "嘉欣突然从座位上弹起来，双手拢在嘴边：“英——语——作——业——！没交的——站起来——！”声浪掀得课本都抖了三抖，全班痛苦地捂住了耳朵。",
    choices: [
      {
        label: "帮她把作业收齐，小声劝她",
        hint: "嘉欣好感 +10 · 学力 −2 · 纪律 −4",
        tone: "good",
        resolve: function (g) {
          g.change({ discipline: -4, study: -2 });
          g.aff("jiaxin", 10, "……哼，算你有眼力。下次收作业我先收你的！");
          g.say("player", "嘉欣，小点声，我帮你一起收。");
          g.note("你帮嘉欣把作业按科目分好，她难得压低了音量，教室终于安静下来：纪律 −4 · 学力 −2 · 嘉欣好感 +10。", "good");
        }
      },
      {
        label: "小声提醒：现在是上课",
        hint: "纪律 −3 · 嘉欣好感 −5",
        tone: "neutral",
        resolve: function (g) {
          g.change({ discipline: -3 });
          g.aff("jiaxin", -5, "你懂什么！耽误交作业你负责？");
          g.note("嘉欣白了你一眼，但总算闭了嘴。纪律 −3，嘉欣好感 −5。", "info");
        }
      },
      {
        label: "捂住耳朵装没听见",
        hint: "专注 −3 · 嘉欣好感 −2",
        tone: "neutral",
        resolve: function (g) {
          g.change({ focus: -3 });
          g.aff("jiaxin", -2, "装什么装，待会儿你也得交！");
          g.note("你捂住耳朵硬扛这一嗓子，耳膜嗡嗡作响：专注 −3。嘉欣觉得你不配合，好感 −2。", "bad");
        }
      }
    ]
  },

  J02: {
    id: "J02", owner: "jiaxin", icon: "📚", title: "两份课代表的作业山",
    desc: "嘉欣抱着一摞英语作业，又拖来一箱生物练习册，在讲台边跺脚大喊：“到底先收哪一科——！交了的举手！没交的也举手！”全班再一次集体一抖。",
    choices: [
      {
        label: "帮她按科目分好",
        hint: "学力 −2 · 纪律 −5 · 嘉欣好感 +8",
        tone: "good",
        resolve: function (g) {
          g.change({ study: -2, discipline: -5 });
          g.aff("jiaxin", 8, "算你识货，这才是课代表的好搭档！");
          g.note("你把英语和生物作业分得整整齐齐，嘉欣的嗓门都降了八度：学力 −2 · 纪律 −5 · 嘉欣好感 +8。", "good");
        }
      },
      {
        label: "举手：先收英语",
        hint: "学力 +2 · 嘉欣好感 −3",
        tone: "neutral",
        resolve: function (g) {
          g.change({ study: 2 });
          g.aff("jiaxin", -3, "你是谁课代表？");
          g.note("你趁乱多背了两个单词：学力 +2。嘉欣嫌你插嘴，好感 −3。", "info");
        }
      },
      {
        label: "偷偷把她的嗓门录下来",
        hint: "专注 +4 · 纪律 +5",
        tone: "danger",
        resolve: function (g) {
          g.change({ focus: 4, discipline: 5 });
          g.say("jiaxin", "你居然还敢录？！快删掉！");
          g.note("嘉欣的“高音喇叭”被录了个正着，全班憋笑憋得精神一振：专注 +4。不过课堂纪律 +5。", "event");
        }
      }
    ]
  },

  T01: {
    id: "T01", owner: "yiteng", icon: "🩲", title: "蓝色内裤与小说",
    desc: "张艺腾今天照例只穿着那条标志性的蓝色内裤来上课，腿翘在椅子上，正入迷地翻着一本小说。老师朝这边走过来，他却浑然不觉。",
    choices: [
      {
        label: "把外套借给他遮一遮",
        hint: "张艺腾好感 +10 · 专注 −3",
        tone: "good",
        resolve: function (g) {
          g.change({ focus: -3 });
          g.aff("yiteng", 10, "好兄弟！下次小说先给你看！");
          g.note("你把自己的外套递给张艺腾。他感激地朝你比了个大拇指，你折腾出一身汗：专注 −3，张艺腾好感 +10。", "good");
        }
      },
      {
        label: "小声提醒他收好小说",
        hint: "张艺腾好感 +4 · 纪律 −3",
        tone: "neutral",
        resolve: function (g) {
          g.change({ discipline: -3 });
          g.aff("yiteng", 4, "知道了知道了……再看完这一页。");
          g.note("你从桌底下踢了踢张艺腾的椅子，他手忙脚乱地把小说塞进课本：纪律 −3，张艺腾好感 +4。", "info");
        }
      },
      {
        label: "凑过去一起看",
        hint: "学力 +3 · 纪律 +8 · 张艺腾好感 +5",
        tone: "danger",
        resolve: function (g) {
          g.change({ study: 3, discipline: 8 });
          g.aff("yiteng", 5, "有眼光！这段超精彩。");
          g.note("你俩头碰头看了一页小说，文笔确实不错：学力 +3、张艺腾好感 +5。老师在讲台上咳了一声，纪律 +8。", "event");
        }
      }
    ]
  },

  T02: {
    id: "T02", owner: "yiteng", icon: "📖", title: "被没收的小说",
    desc: "老师停在张艺腾桌边，伸手就要抽走那本小说。张艺腾一手护着蓝色内裤，一手死死按住书，拼命朝你使眼色。",
    choices: [
      {
        label: "假装提问，把老师引开",
        hint: "70% 成功：张艺腾好感 +12 / 失败：专注 −5 · 纪律 +10",
        tone: "good",
        resolve: function (g) {
          if (g.roll(0.7)) {
            g.aff("yiteng", 12, "神了！你简直是我的救星！");
            g.note("你高高举手问了一个超长的问题，老师的注意力被成功引开。张艺腾抱着小说长舒一口气：好感 +12。", "good");
          } else {
            g.change({ focus: -5, discipline: 10 });
            g.markCaught("替张艺腾引开老师失败");
            g.say("teacher", "你问题倒是不少。书先放我这儿，下课来拿。");
            g.note("老师没上当，顺手把小说也收了：专注 −5 · 纪律 +10，还被记了一次名字。", "bad");
          }
        }
      },
      {
        label: "帮他把小说藏进桌洞",
        hint: "张艺腾好感 +8 · 20% 被一起点名",
        tone: "good",
        resolve: function (g) {
          g.aff("yiteng", 8, "好兄弟，这本先借你看！");
          if (g.roll(0.2)) {
            g.change({ discipline: 10 });
            g.markCaught("帮张艺腾藏小说被一起点名");
            g.say("teacher", "你们两个，书交出来。下课来办公室。");
            g.note("你刚把小说扫进桌洞，老师的目光就扫了过来：纪律 +10，被一起点名。张艺腾好感 +8。", "bad");
          } else {
            g.note("你眼疾手快把小说藏进桌洞，老师什么也没发现。张艺腾朝你比口型：够义气！好感 +8。", "good");
          }
        }
      },
      {
        label: "低头继续听课",
        hint: "学力 +3 · 张艺腾好感 −3",
        tone: "neutral",
        resolve: function (g) {
          g.change({ study: 3 });
          g.aff("yiteng", -3, "没义气……");
          g.note("你假装什么都没看见，认真记下知识点：学力 +3。张艺腾朝你翻了个白眼，好感 −3。", "info");
        }
      }
    ]
  },

  M01: {
    id: "M01", owner: "music", icon: "🎼", title: "听音辨器：随堂小测", classes: ["music"],
    desc: "音乐老师按下播放键，音箱里流出一段圆润的旋律。“谁来告诉我，这是什么乐器？”她笑眯眯地补充，“答不上来，就再加五分钟拖堂。”",
    choices: [
      {
        label: "认真听，举手作答",
        hint: "学力 +4 · 专注 −2",
        tone: "good",
        resolve: function (g) {
          g.change({ study: 4, focus: -2 });
          g.say("player", "是双簧管！");
          g.say("teacher", "耳朵不错。坐下吧。");
          g.note("你答对了乐器，音乐老师难得地没有加时：学力 +4 · 专注 −2。", "good");
        }
      },
      {
        label: "偷看同桌的答案",
        hint: "学力 +2 · 纪律 +5",
        tone: "neutral",
        resolve: function (g) {
          g.change({ study: 2, discipline: 5 });
          g.say("teacher", "我在讲台上看得一清二楚。");
          g.note("你偷瞄同桌的答案，学力 +2，却被音乐老师逮了个正着：纪律 +5。", "info");
        }
      },
      {
        label: "低头装睡",
        hint: "专注 +4 · 学力 −2",
        tone: "neutral",
        resolve: function (g) {
          g.change({ focus: 4, study: -2 });
          g.say("teacher", "……下课来我办公室听一遍。");
          g.note("你趴了一会儿，精神确实回来了：专注 +4。至于音乐知识嘛……学力 −2。", "info");
        }
      }
    ]
  },

  M02: {
    id: "M02", owner: "music", icon: "🎹", title: "期末汇演选曲", classes: ["music"],
    desc: "音乐老师把一沓歌谱拍在讲台上：“期末汇演，我们班必须拿第一。唱哪首？你们说了算。”全班七嘴八舌，她偏偏把目光落在你身上。",
    choices: [
      {
        label: "提议唱《艾文昊全家之歌》",
        hint: "全员好感 +4 · 艾斯贼好感 +5 · 纪律 +10",
        tone: "danger",
        resolve: function (g) {
          g.change({ discipline: 10, aff: { zhang: 4, chen: 4, ai: 4, yiteng: 4, jiaxin: 4 } });
          g.aff("ai", 5, "还得是你懂我！");
          g.say("teacher", "……这歌倒是很有精神。就听你的。");
          g.note("全班沸腾了：全员好感 +4，艾斯贼好感再 +5。音乐老师也跟着哼了两句，不过课堂纪律 +10。", "event");
        }
      },
      {
        label: "推荐一首正经的合唱曲",
        hint: "学力 +3 · 纪律 −4",
        tone: "good",
        resolve: function (g) {
          g.change({ study: 3, discipline: -4 });
          g.say("teacher", "有品位。终于有人不是来搞笑的。");
          g.note("你认真说了选曲理由，音乐老师当场记下了你的建议：学力 +3 · 纪律 −4。", "good");
        }
      },
      {
        label: "低调，不发表意见",
        hint: "专注 +2",
        tone: "neutral",
        resolve: function (g) {
          g.change({ focus: 2 });
          g.note("你缩了缩脖子没有接话，安静地缓了口气：专注 +2。", "info");
        }
      }
    ]
  },

  /* ---------------- 冯老师 · 生物课 ---------------- */
  B01: {
    id: "B01", owner: "feng", icon: "🔬", title: "显微镜下的洋葱", classes: ["biology"],
    desc: "生物课做“观察洋葱表皮细胞”。冯老师刚转身去拿碘液，隔壁组的显微镜就被调成了最大亮度，视野里白得能当太阳。她眯起眼睛：“谁干的？”",
    choices: [
      {
        label: "举手，把视野调回低倍镜",
        hint: "70% 成功：学力 +4 / 30% 失败：专注 −3",
        tone: "good",
        resolve: function (g) {
          if (g.roll(0.70)) {
            g.change({ study: 4 });
            g.say("teacher", "对焦很清楚。观察得很仔细，坐下吧。");
            g.note("你调好反光镜和低倍镜，视野立刻清晰了：学力 +4。冯老师难得点头。", "good");
          } else {
            g.change({ focus: -3 });
            g.say("teacher", "手别抖。下课留下来再看一遍。");
            g.note("越调越糊，光斑晃得你眼睛发酸：专注 −3。", "bad");
          }
        }
      },
      {
        label: "低头装作在调焦",
        hint: "学力 +2 · 纪律 +4",
        tone: "neutral",
        resolve: function (g) {
          g.change({ study: 2, discipline: 4 });
          g.note("你悄悄把亮度调了回来，佯装无事发生：学力 +2 · 纪律 +4。冯老师扫了一眼。", "info");
        }
      },
      {
        label: "跟着起哄“亮瞎了”",
        hint: "专注 +3 · 纪律 +6",
        tone: "danger",
        resolve: function (g) {
          g.change({ focus: 3, discipline: 6 });
          g.say("teacher", "起哄的，站到下课。");
          g.note("你喊得最大声，全班笑成一片：专注 +3。冯老师把名字记在了纪律本上：纪律 +6。", "event");
        }
      }
    ]
  },

  B02: {
    id: "B02", owner: "feng", icon: "🧫", title: "果蝇的逃逸", classes: ["biology"],
    desc: "“把培养瓶盖好！”冯老师话音未落，一只果蝇已经从瓶口溜了出来，绕着吊扇开始了自由飞行。全班的目光跟着它转。",
    choices: [
      {
        label: "帮冯老师抓住果蝇",
        hint: "60% 成功：学力 +3 / 40% 失败：纪律 +5",
        tone: "good",
        resolve: function (g) {
          if (g.roll(0.60)) {
            g.change({ study: 3 });
            g.say("teacher", "身手不错。实验观察就缺你这种眼神。");
            g.note("你稳稳扣住培养瓶，果蝇归位：学力 +3。冯老师看你的眼神都温和了。", "good");
          } else {
            g.change({ discipline: 5 });
            g.say("teacher", "瓶子差点摔了！你们组，纪律扣分。");
            g.note("果蝇没抓到，培养瓶还差点被你碰翻：纪律 +5。", "bad");
          }
        }
      },
      {
        label: "提醒同桌关好培养瓶",
        hint: "张艺腾好感 +4 · 纪律 −3",
        tone: "good",
        resolve: function (g) {
          g.change({ discipline: -3 });
          g.aff("yiteng", 4, "谢了，刚才看得太入迷了。");
          g.note("你顺手替张艺腾把瓶盖拧紧，冯老师没再追究：张艺腾好感 +4 · 纪律 −3。", "good");
        }
      },
      {
        label: "假装认真观察飞行轨迹",
        hint: "专注 +3 · 学力 −1",
        tone: "neutral",
        resolve: function (g) {
          g.change({ focus: 3, study: -1 });
          g.note("你托着下巴看得入神，倒真放松了一点：专注 +3。至于实验报告……学力 −1。", "info");
        }
      }
    ]
  },

  B03: {
    id: "B03", owner: "feng", icon: "🌱", title: "豌豆杂交大翻车", classes: ["biology"],
    desc: "冯老师讲孟德尔，讲到兴头上突然发问：“纯合高茎和矮茎杂交，子一代表现为什么？”她顺手点起了你们组。",
    choices: [
      {
        label: "高声回答：全是高茎",
        hint: "学力 +4 · 纪律 −4",
        tone: "good",
        resolve: function (g) {
          g.change({ study: 4, discipline: -4 });
          g.say("teacher", "对。显性性状，坐下。");
          g.note("你答得干脆利落，冯老师很满意：学力 +4 · 纪律 −4。", "good");
        }
      },
      {
        label: "小声翻书找答案",
        hint: "学力 +2 · 专注 −2",
        tone: "neutral",
        resolve: function (g) {
          g.change({ study: 2, focus: -2 });
          g.note("你翻到孟德尔那一页，总算找到了答案：学力 +2。冯老师盯着呢：专注 −2。", "info");
        }
      },
      {
        label: "用“看运气”蒙一个",
        hint: "50% 成功：学力 +3 / 50% 失败：纪律 +5",
        tone: "neutral",
        resolve: function (g) {
          if (g.roll(0.50)) {
            g.change({ study: 3 });
            g.note("你随口一蒙居然蒙对了：学力 +3。冯老师挑了挑眉：“下次说理由。”", "good");
          } else {
            g.change({ discipline: 5 });
            g.say("teacher", "生物不是掷骰子。你再站一会儿。");
            g.note("你蒙错了，冯老师让你站着听课：纪律 +5。", "bad");
          }
        }
      }
    ]
  }
};

/* ------------------------------------------------------------
 * 黄老师的台词
 * ------------------------------------------------------------ */
window.TEACHER_INTROS = [
  "翻开课本第 42 页。今天谁要是让我记名字，明天中午就别想吃饭了。",
  "都把嘴闭上。我的耐心和粉笔一样，不多了。",
  "英语课代表把作业收一下。没带的，下课来我办公室喝茶。",
  "这节课我们讲重点。谁在底下搞小动作，我后脑勺也长着眼睛。",
  "我先说好，今天纪律扣分，明天全班留堂。不信的可以试试。"
];

window.TEACHER_NAME_LINES = [
  "{name}，别以为我对着黑板就看不见你。",
  "{name}，坐直了。",
  "我看看……{name}，你今天最好安分一点。",
  "这节英语课，{name}，你别给我整幺蛾子。"
];

window.TEACHER_IDLE_LINES = [
  "……翻开课本，我们继续。",
  "我看看是谁在桌底下搞小动作。",
  "这道题我找个同学来回答。",
  "安静。我的耳朵很好使。",
  "还有几分钟下课，都给我坐直了。",
  "背单词的声音大一点，我没听见。"
];

window.TEACHER_SETTLE_LINES = {
  bomb: [
    "今天纪律扣了两分，明天中午吃饭前留堂十分钟。我本来不想这样的。",
    "纪律本都写满了，你们真是给我长脸。明天中午，一个都别想溜。",
    "我再说最后一遍：明天中午吃饭前，全班留堂十分钟。"
  ],
  watch: [
    "纪律倒是没爆，但你们几个已经被我记在“重点关注”名单上了。",
    "别以为没到线就没事。今天被点名的人，我都记着呢。"
  ],
  clear: [
    "……行，今天还算老实。下课。",
    "这节总算没让我记名字。继续保持。",
    "笔记都记好了吗？没记好的，回去自己补。"
  ]
};

window.TEACHER_LECTURE_LINES = [
  "昨天我说过的话，今天兑现。今天中午吃饭前，全班留堂十分钟。我本来不想这样的。",
  "一个人讲话，全班留堂。今天中午，谁也别想去食堂。",
  "把作业都拿出来。留堂这十分钟，我们好好聊聊“纪律”两个字怎么写。"
];

window.TEACHER_AURA_LINES = [
  "张哥的邋遢光环发作了……",
  "一股难以言喻的味道飘了过来。",
  "张哥抖了抖他那件一个月没换的睡衣。"
];

/* ------------------------------------------------------------
 * 音乐课：开场白、拖堂台词、被点同学与拖堂回合选项
 * ------------------------------------------------------------ */
window.MUSIC_INTROS = [
  "把音乐书翻到第 18 页。今天我们先听一段旋律，课后再聊聊你们听到了什么。",
  "都坐好。音乐课的时间很短——至少下课铃响之前是这么回事。",
  "这节课我们练耳。听不出来的同学，待会儿就多留一会儿吧。",
  "先别急着看表。音乐这个东西，要慢慢品。",
  "今天可是有随堂小测的。答不上来的人，陪我一起拖堂。"
];

window.MUSIC_IDLE_LINES = [
  "这段旋律还没听完呢，别急着走神。",
  "我在讲台上看得很清楚。",
  "还有几拍，大家再坚持一下。",
  "这个节奏，你们听出是几拍子了吗？"
];

window.MUSIC_SETTLE_LINES = {
  bomb: [
    "今天音乐课纪律扣得有点多。黄老师刚才从后门路过，可都记下了。",
    "你们音乐课这么吵，明天中午黄老师大概要请你们吃饭前“聊一聊”了。",
    "纪律条都这样了。下一节课前，黄老师应该会来找你们。"
  ],
  watch: [
    "有几位同学今天特别“活跃”。我已经把名字记下来，交给黄老师了。",
    "没到线也别高兴太早。被点到名的同学，黄老师会重点看的。"
  ],
  clear: [
    "……行吧，今天还算听话。不过，下课铃只是我的开场白。",
    "这节音乐课没有给黄老师添麻烦，值得表扬。现在，我们开始拖堂。",
    "旋律记住了吗？没记住也没关系，反正我们还要留一会儿。"
  ]
};

window.DETAIN_END_LINES = [
  "好了，今天就到这儿。下次音乐课，我们继续。",
  "时间差不多了。下课——这次是真的。",
  "你们的表现我都记住了。下次拖堂，还找你们。"
];

window.DETAIN_POINT_LINES = [
  "才刚下课就想走？来，请这位同学上台分享一下音乐鉴赏。",
  "别急着收书包。换一位同学，来聊聊你从刚才的旋律里听到了什么。",
  "铃声响了不代表结束。最后一回合，再来一位同学说说你的感受。"
];

window.DETAIN_SHARES = {
  player: [
    "这首曲子……让我想起了周五放学的铃声。",
    "我觉得音乐老师弹得特别好，尤其是最后一个和弦！"
  ],
  zhang: [
    "这首曲子有一股……阳光晒过被子的味道。",
    "我听出了自由。像终于不用洗睡衣的那种自由。"
  ],
  chen: [
    "这个编曲的鼓点很适合写代码，循环播放三百遍。",
    "老师，我能用大屏给它配个可视化吗？"
  ],
  ai: [
    "这前奏一响，我脑子里全是《艾文昊全家之歌》。",
    "老师，下个副歌我能接一段吗？就一段！"
  ],
  yiteng: [
    "这个旋律，像小说主角翻到最后一页时的风。",
    "我建议把这曲子当广播站片尾曲，每天拖堂都能用。"
  ],
  jiaxin: [
    "这首曲子的音量，还没我收作业的时候大。",
    "如果副歌部分改成“交作业”，我觉得全班都会醒。"
  ]
};

window.DETAIN_CHOICES = [
  {
    label: "认真鉴赏",
    hint: "学力 +3 · 专注 −2 · 被点同学好感 +2",
    tone: "good",
    resolve: function (g) {
      var called = g.state.detain.lastCalled;
      g.change({ study: 3, focus: -2 });
      if (called && called !== "player") {
        g.aff(called, 2, "谢谢你的认真点评……我记住你了。");
        g.note("你认真听完了分享，还补充了一句节奏上的亮点：学力 +3 · 专注 −2 · 上台同学好感 +2。", "good");
      } else {
        g.note("轮到你上台分享。你认真说了自己的感受，音乐老师点了点头：学力 +3 · 专注 −2。", "good");
      }
    }
  },
  {
    label: "假装陶醉",
    hint: "专注 +4 · 纪律 +4",
    tone: "neutral",
    resolve: function (g) {
      g.change({ focus: 4, discipline: 4 });
      g.say("player", "（闭上眼睛，随着节拍缓慢点头）……太有层次了。");
      g.note("你闭眼点头，装得自己都信了。精神确实放松了一点：专注 +4；不过音乐老师觉得你太投入，纪律 +4。", "info");
    }
  },
  {
    label: "偷偷看小说",
    hint: "学力 +2 · 纪律 +6 · 张艺腾好感 +3",
    tone: "danger",
    resolve: function (g) {
      g.change({ study: 2, discipline: 6 });
      g.aff("yiteng", 3, "你也看上瘾了？下回我借你前面那本！");
      g.note("你偷偷翻了两页小说，被张艺腾发现后朝你挤了挤眼：学力 +2 · 张艺腾好感 +3。音乐老师可没漏看，纪律 +6。", "event");
    }
  }
];

window.JIAXIN_SHOUT_LINES = [
  "英——语——作——业——！没交的，站起来——！",
  "生——物——练——习——册——！最后一排！别装听不见——！",
  "交——作——业——啦——！我数三声——三——二——一——！"
];

/* ============================================================
 * V1.0 · 生物老师冯老师
 * ============================================================ */
window.FENG_INTROS = [
  "翻开课本第三章。这节课讲细胞，也讲纪律。",
  "我的课有个规矩：纪律过了六十，全班起立。答对的，才有资格坐下。",
  "别急着翻书。先抬头，看看黑板上的细胞图。",
  "生物不是背出来的，是看出来的。眼睛都给我睁大。",
  "谁要是让我讲到下课铃响了还停不下来，那就再讲两回合。"
];

window.FENG_STAND_LINES = [
  "纪律过六十了？全班起立！答对问题的人，才能坐下。",
  "都站起来！别看我，看题。答对了自然让你坐。",
  "纪律线都过六十了，还坐着干什么？全班起立，听题！"
];

window.FENG_ANSWER_RIGHT = [
  "答对了。坐下吧，下次继续举手。",
  "很好，思路很清楚。你可以坐下了。",
  "这才叫听课。坐下，其他人还站着。"
];

window.FENG_ANSWER_WRONG = [
  "答错了。站着听，印象更深。",
  "再想想。先站一会儿，把知识点记牢。",
  "不对。你们班这生物，还得我多拖两回合。"
];

window.FENG_DETAIN_END_LINES = [
  "好了，两回合到了。这节课——我是说，这节生物课，真的下课了。",
  "铃响过两回了，我也讲得差不多了。下次生物课，我们还接着聊。",
  "坐下吧，都坐下吧。下节课记得把细胞图带齐全。"
];

window.FENG_DETAIN_CORRECT_LINES = [
  "全班答对了。坐下吧，这次真让你们走。",
  "没问题，看来刚才那两道题没白站。都坐下。",
  "这回齐了。坐下——记得复习。"
];

window.FENG_DETAIN_WRONG_LINES = [
  "还错？那就再站一会儿，我把这道题讲完再下课。",
  "都站着听我把话说完。这个知识点，考试要考。",
  "答不上来就继续站着。生物课，不能糊弄过去。"
];

window.BIO_QUESTIONS = [
  { q: "细胞进行有氧呼吸的主要场所是？", options: ["线粒体", "叶绿体", "核糖体", "高尔基体"], answer: 0 },
  { q: "绿色植物进行光合作用的场所是？", options: ["叶绿体", "线粒体", "液泡", "细胞核"], answer: 0 },
  { q: "细胞中合成蛋白质的场所是？", options: ["核糖体", "溶酶体", "中心体", "高尔基体"], answer: 0 },
  { q: "植物细胞具有而动物细胞没有的结构是？", options: ["细胞壁", "细胞膜", "细胞质", "线粒体"], answer: 0 },
  { q: "成熟的人体红细胞没有下列哪种结构？", options: ["细胞核", "细胞膜", "细胞质", "血红蛋白"], answer: 0 },
  { q: "孟德尔进行遗传实验时主要使用的植物是？", options: ["豌豆", "玉米", "拟南芥", "水稻"], answer: 0 },
  { q: "血液中主要负责运输氧气的是？", options: ["血红蛋白", "血小板", "白细胞", "血浆蛋白"], answer: 0 },
  { q: "体细胞增殖产生新体细胞的主要方式是？", options: ["有丝分裂", "减数分裂", "无丝分裂", "出芽生殖"], answer: 0 },
  { q: "显微镜的放大倍数等于？", options: ["目镜倍数 × 物镜倍数", "目镜倍数 + 物镜倍数", "物镜倍数 − 目镜倍数", "目镜倍数 ÷ 物镜倍数"], answer: 0 },
  { q: "在生态系统中，绿色植物属于？", options: ["生产者", "消费者", "分解者", "非生物成分"], answer: 0 },
  { q: "人体内能降低血糖的激素主要是？", options: ["胰岛素", "胰高血糖素", "肾上腺素", "甲状腺激素"], answer: 0 },
  { q: "细胞膜的主要功能不包括？", options: ["控制物质进出", "进行信息交流", "保护细胞内部", "合成全部蛋白质"], answer: 3 },
  { q: "植物吸收水分和无机盐的主要部位是？", options: ["根尖成熟区", "根尖分生区", "叶片气孔", "茎的形成层"], answer: 0 },
  { q: "DNA 主要存在于细胞的哪个结构中？", options: ["细胞核", "核糖体", "高尔基体", "细胞壁"], answer: 0 }
];
