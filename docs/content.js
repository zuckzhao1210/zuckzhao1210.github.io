// 仅填写准备公开的资料。留空时使用默认界面，联系方式留空时隐藏。
window.homepage = {
  name: 'Bilgewater',
  headline: 'Welcome to\nBilgewater',
  intro: '“The sea has no memory. But I do.”',
  introAuthor: 'Gangplank',
  footerQuote: '“Neither the flames nor the depths could claim me.”',
  bio: 'I’m Zhe Zhao, based in Beijing, China. I develop robotics software and backend systems.\n\nI love playing Gangplank in League of Legends, but I’m only Emerald.',
  zh: {
    headline: '欢迎来到\n比尔吉沃特',
    intro: '“大海没有记忆，但我有。”',
    introAuthor: '普朗克',
    footerQuote: '“不管是烈火还是深海，都取不走我的命。”',
    bio: '我是赵哲，现居中国北京，从事机器人软件和后端系统开发。\n\n我喜欢在《英雄联盟》里玩普朗克，不过段位只有翡翠。',
  },
  avatar: 'media/zhe-zhao.png',
  links: [
    { label: 'zuckzhao@126.com', url: 'mailto:zuckzhao@126.com' },
    { label: 'zhaozheupc@gmail.com', url: 'mailto:zhaozheupc@gmail.com' },
    { label: 'GitHub · zuckzhao1210', url: 'https://github.com/zuckzhao1210?tab=repositories' },
  ],
  projects: [
    {
      title: 'ByteScope',
      slug: 'bytescope',
      topic: '工业通信与调试工具',
      tags: ['Python', 'Modbus TCP', 'Siemens S7', 'OPC UA', 'Windows'],
      description: 'Windows 工业通信调试台，支持 Modbus TCP、Siemens S7 与 OPC UA 的原始位与字节查看、掩码合并写入与本机模拟。',
      url: 'https://github.com/zuckzhao1210/ByteScope',
      icon: 'nautilus',
      date: '2026',
      body: [
        'ByteScope 是一款面向工业现场的 Windows 通信调试台，用于在无需预先定义信号表或工位逻辑的情况下，直接查看与修改设备的原始位（Bit）与字节（Byte）。',
        '协议支持涵盖 Modbus TCP（FC01–FC06 / FC15–FC16）、Siemens S7（I/Q/M/DB 区映射访问）以及 OPC UA（支持匿名与 Basic256Sha256 证书加密），并内置三协议本机环回模拟器，方便离线联调与回归测试。',
        '界面采用左侧持续轮询、右侧按位翻转或 HEX/DEC 编辑、底部记录通信应答的布局。默认只读连接、写前二次确认与按掩码局部合并写入降低了现场误操作风险，并支持 JSON 参数保存与最多 5000 条 CSV 通信日志导出。',
      ],
    },
    {
      title: 'FluxDown RS',
      slug: 'fluxdown-rs',
      topic: '桌面应用与系统工具',
      tags: ['Rust', 'Tauri v2', 'Windows', 'HLS', 'MV3 Extension'],
      description: '基于 Rust + Tauri v2 的轻量高性能 Windows 多线程下载器，支持自适应分片窃取、HLS 流媒体解密下载与浏览器接管。',
      url: 'https://github.com/zuckzhao1210/fluxdown-rs',
      icon: 'ship',
      date: '2026',
      body: [
        'FluxDown RS 是一款采用 Rust 异步内核与零构建原生 HTML/CSS/JS 前端打造的 Windows 多线程下载器，体积小巧、启动迅速。',
        '核心下载引擎支持 HTTP Range 动态分片与 Work-Stealing（分片窃取）调度，可根据实时吞吐与服务端状态动态扩缩并发，支持安全断点续传与重定向复用；同时原生支持 HLS（.m3u8）清晰度变体探测、分片并发拉取及 AES-128 加密流自动解密合并。',
        '配套 Chrome / Edge MV3 浏览器扩展与 Native Messaging 桥接，可无缝接管浏览器下载与网页视频嗅探；客户端支持深浅色主题、系统托盘、悬浮进度条、剪贴板监听、通配符批量任务、代理/限速、哈希校验及 Windows DPAPI 凭据加密存储。',
      ],
    },
  ],
  // 可选：启用 GitHub Discussions 评论（需在仓库开启 Discussions 并前往 https://giscus.app 获取 repoId 与 categoryId）
  // comments: {
  //   repo: 'zuckzhao1210/zuckzhao1210.github.io',
  //   repoId: '',
  //   category: 'Announcements',
  //   categoryId: '',
  // },
  // 可选：轻量无 Cookie 访问统计（填任意一个即可自动启用）
  // analytics: {
  //   cloudflareToken: '', // Cloudflare Web Analytics beacon token
  //   goatcounter: '',     // 例如 'https://your-site.goatcounter.com/count'
  // },
  notes: [
    // { title: '文章标题', slug: 'my-note', topic: '前端开发', tags: ['Web'], body: ['第一段', '第二段'], description: '摘要', url: 'https://...', date: '2026-01-01', icon: 'compass' },
  ],
};
