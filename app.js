// 1. 现场 90° 正俯拍工位 ROI 交互详情数据
const roiData = {
  ROI_JIG: {
    title: "ROI_JIG 中央白色定位治具核心区",
    desc: "承载黑色异形总成工件的核心装配台面。由于单一固定产品的螺孔物理拓扑恒定，采用 YOLO11s-pose 提取工件 4 个基准结构角点并实时求解单应性变换矩阵 H（Homography），即使工件或白色垫板在桌面上发生 ±15° 旋转或微移，P1~P4 螺孔判定靶圈也会精准跟随工件刚体对齐。",
    bullets: [
      "<strong>关联模型</strong>：<code>YOLO11s-det</code> (工件在位检测) + <code>YOLO11s-pose</code> (4基准角点单应性校准)",
      "<strong>完成判定</strong>：电批批头关键点落入目标螺孔半径 R≤22px 内且右手握批驻留 ≥ 1.2s（30帧）",
      "<strong>违规拦截</strong>：未按序完成全部 P1~P4 锁附即将工件移出 <code>ROI_JIG</code> 超过 1.5s，立即触发漏步声光报警"
    ]
  },
  ROI_SCREW: {
    title: "ROI_SCREW 下方蓝色螺丝料盒取钉区",
    desc: "位于白色定位治具正下方的蓝色螺丝盒电子围栏。用于识别工人左手（佩戴白色防静电手套）伸入料盒拾取螺丝的前置触发动作，构建完整的“取钉 -> 对孔 -> 电批锁附”时序证据链。",
    bullets: [
      "<strong>关联关键点</strong>：操作员 <code>left_wrist</code> (左手腕/手掌中心点) 与蓝色料盒多边形交集判定",
      "<strong>防抖阈值</strong>：左手关键点进入 <code>ROI_SCREW</code> 驻留 ≥ 0.25s（6帧）记为一次有效取钉事件",
      "<strong>协同作用</strong>：结合取钉计数校验锁附次数，防止空打电批或假动作骗过视觉检测"
    ]
  },
  POSE_TOOL: {
    title: "电批检测框 + 左右手腕关键点空间向量",
    desc: "仅靠目标检测框（Bounding Box）只能知道画面里有电批，无法精确区分批头正在打哪一颗邻近螺丝。通过提取悬挂电批的首尾两个关键点构成空间指向向量，并与工人左右手腕骨骼点融合，实现亚厘米级锁附孔位归属判定。",
    bullets: [
      "<strong>检测输出</strong>：<code>electric_screwdriver</code> 边界框 + 批尾/批头 2 个方向关键点",
      "<strong>姿态融合</strong>：右手腕握持批身 + 左手扶钉对准批头，双证据确认真实锁附动作",
      "<strong>抗遮挡能力</strong>：即便低头时蓝色防静电帽挡住工件上半部，下半部或侧向电批向量仍可持续跟踪"
    ]
  },
  ROI_FEED: {
    title: "ROI_FEED 左侧流水线来料与排线流转槽",
    desc: "监控左侧传送槽内的待装配黑色塑胶总成壳体与白色线束组件拾取/流转状态，用于触发单件 SOP 状态机的新周期初始化（Cycle Reset）。",
    bullets: [
      "<strong>周期起点</strong>：检测到双手从 <code>ROI_FEED</code> 取出新壳体并放入中央 <code>ROI_JIG</code> 时自动开启新工单周期",
      "<strong>线束监控</strong>：跟踪白色排线插头拾取动作，校验步骤 4 线束插接是否到位",
      "<strong>防漏检保护</strong>：若上件未消警即从左侧强行取新件覆盖，保持红灯持续报警并追加异常标记"
    ]
  },
  ROI_LABEL: {
    title: "ROI_LABEL 上方自动出标/辅料设备区",
    desc: "监控工位正上方出标机/辅料台区域的标签拾取动作。若该工位 SOP 包含贴二维码标签工序，手部必须先触达此区域取标再贴附至工件指定贴标位。",
    bullets: [
      "<strong>触发条件</strong>：左手或右手腕关键点进入 <code>ROI_LABEL</code> 区域 ≥ 0.3s",
      "<strong>顺序约束</strong>：必须在全部螺孔锁附合格（步骤2/3 DONE）后执行取标，逆序贴标即时预警",
      "<strong>灵活开关</strong>：无贴标工序的工位可在后台 JSON 模板中一键禁用该 ROI"
    ]
  },
  ROI_NG: {
    title: "ROI_NG 左上角红色不良品隔离区",
    desc: "对应现场台面左上角红色标识的不良品（NG）放置区。若工人在装配中途发现来料外观不良并将工件放入该区域，状态机自动识别为正常报废隔离，不误报 SOP 漏步违规。",
    bullets: [
      "<strong>智能豁免</strong>：未完工工件移入 <code>ROI_NG</code> 区时，状态机自动重置当前周期为 <code>NG_ISOLATED</code>，免触发漏步红灯",
      "<strong>数据统计</strong>：自动累加本班次来料不良隔离次数并留存快照备查"
    ]
  }
};

// 初始化 ROI 点击交互与底图切换
document.querySelectorAll(".roi-zone").forEach((zone) => {
  zone.addEventListener("click", () => {
    document.querySelectorAll(".roi-zone").forEach((z) => z.classList.remove("selected"));
    zone.classList.add("selected");
    const key = zone.getAttribute("data-roi");
    const info = roiData[key];
    if (!info) return;
    document.getElementById("roiTitle").textContent = info.title;
    document.getElementById("roiDesc").textContent = info.desc;
    document.getElementById("roiBullets").innerHTML = info.bullets.map((b) => `<li>${b}</li>`).join("");
  });
});

const toggleBgBtn = document.getElementById("toggleBgBtn");
const visionStage = document.getElementById("visionStage");
const bpBackdrop = document.getElementById("bpBackdrop");
toggleBgBtn.addEventListener("click", () => {
  const isBlueprint = visionStage.classList.toggle("blueprint-mode");
  bpBackdrop.setAttribute("opacity", isBlueprint ? "1" : "0.25");
  toggleBgBtn.textContent = isBlueprint
    ? "切换为：现场90°正俯拍实景底图"
    : "切换为：脱敏工程蓝图底图";
});

// 2. 系统物理部署拓扑图节点详情数据
const deployNodeData = {
  gpu_host: {
    badge: "核心算力与业务中枢",
    title: "RTX 5090 核心推理与业务主机",
    desc: "利旧厂家现有 RTX 5090 (32GB) 显卡，单机通过 6 个解耦 Docker 容器承载 20 路流媒体网关、DeepStream 9.2 显存零拷贝推理、SOP 状态机、Modbus 守护与违规切片归档。",
    specs: [
      { k: "双网卡 IP 隔离规划", v: "eth0: 192.168.100.10/24 (工业视觉专网)\neth1: 10.10.x.10/24 (工厂办公管理网)" },
      { k: "核心软件栈版本红线", v: "Ubuntu 24.04 + Driver ≥570 + DeepStream 9.2 + TensorRT 10.8 (原生支持 Blackwell sm_120)" },
      { k: "硬件准入与供电保护", v: "ATX 3.1 ≥1200W原生12V-2x6电源 | 内存≥64GB | 4TB NVMe证据盘 | 锁功耗墙 nvidia-smi -pl 450" }
    ]
  },
  nvr: {
    badge: "独立全量视频存证节点",
    title: "8盘位企业级 RAID5 独立 NVR",
    desc: "与 AI 推理服务器完全物理独立运行。7×24 小时直接拉取 20 台相机主码流录像，即便 AI 服务器停机升级或重启，产线全程监控录像亦不丢一帧。",
    specs: [
      { k: "网络地址与接入带宽", v: "IP: 192.168.100.20/24 | 接入码流: 20 × 4Mbps = 80Mbps (设备上限 ≥256Mbps)" },
      { k: "磁盘阵列与存储周期", v: "6 × 8TB 企业级监控盘组建 RAID 5 (净可用容量 ~36TiB，存满30天且允许坏1块盘不丢数据)" },
      { k: "通信协议", v: "RTSP over TCP (Port 554) / ONVIF Profile S" }
    ]
  },
  core_sw: {
    badge: "机房核心汇聚层",
    title: "24口全千兆 + 万兆上联核心交换机",
    desc: "部署于中心弱电机房，划分独立 VLAN 100 工业视觉专网，无阻塞汇聚车间两台 PoE+ 接入交换机的 20 路双码流视频、WebRTC 显示流及 Modbus 控制报文。",
    specs: [
      { k: "管理 IP 与 VLAN", v: "192.168.100.1/24 | VLAN 100 (与办公外网隔离)" },
      { k: "总吞吐负载核算", v: "NVR拉流80M + ZLM拉流100M + WebRTC下行20M + WS/Modbus <5M ≈ 总计 205Mbps (千兆/万兆余量极充裕)" },
      { k: "接口配置", v: "与 RTX 5090 主机采用 2.5G/10G 高速链路互联；与车间交换机采用千兆/万兆主干互联" }
    ]
  },
  poe_sw: {
    badge: "车间现场接入与供电层",
    title: "2× 24口全千兆工业 PoE+ 交换机",
    desc: "按产线前后分段就近部署于车间弱电箱内。通过一根六类屏蔽网线同时解决 20 台正俯拍工业相机的 DC 48V PoE 供电与视频传输，免除工位上方 220V 强电施工。",
    specs: [
      { k: "设备 IP 分配", v: "PoE#1: 192.168.100.2 (负责01~10工位)\nPoE#2: 192.168.100.3 (负责11~20工位)" },
      { k: "PoE 供电预算", v: "IEEE 802.3af/at 标准 | 单相机功耗 ~7W，10台仅 ~70W (单交换机额定 PoE 功率 ≥250W)" },
      { k: "接入终端", v: "同段 10 台相机 + 10 台 N100 工位瘦终端 + 导轨式 Modbus-TCP 网络 IO 模块" }
    ]
  },
  modbus_io: {
    badge: "工业级硬件报警与消警执行层",
    title: "3× 16DI/16DO Modbus-TCP 网络 IO 模块",
    desc: "导轨安装于产线弱电箱内，彻底取代不稳定的工控机 USB 继电器。直接通过局域网接收 RTX 5090 服务器指令控制 20 套 24V 声光灯塔，并采集 20 个物理消警按钮信号。",
    specs: [
      { k: "IP 与管辖工位映射", v: "IO#1 (.100.51): WS01~07\nIO#2 (.100.52): WS08~14\nIO#3 (.100.53): WS15~20" },
      { k: "通道容量与冗余", v: "3台共 48DI / 48DO | 实际使用 20路 DI (消警按钮) + 40路 DO (20绿+20红蜂鸣)，余 28DI/8DO 备用" },
      { k: "工业抗干扰等级", v: "TCP Port 502 | DI 2500Vrms 光电隔离 + 100ms 软件上升沿防抖滤波 | DO 继电器触点容量 5A@30VDC" }
    ]
  },
  poe_ipc: {
    badge: "产线视觉感知终端 (×20)",
    title: "20× 正俯拍 1080p PoE 工业网络相机",
    desc: "统一采用工位正上方 1.8~2.2 米垂直 90° 正俯拍架设（2.8mm/4mm 定焦无畸变镜头），完整覆盖来料槽、白色定位治具、蓝色螺丝盒与双手电批作业区。",
    specs: [
      { k: "固定静态 IP 段", v: "192.168.100.101 (#01工位) ~ 192.168.100.120 (#20工位)" },
      { k: "双码流强制规范", v: "主码流: H.264 1080p@25fps CBR 4Mbps (GOP=25)\n子码流: H.264 720p@25fps CBR 1Mbps (无B帧)" },
      { k: "连接数保护", v: "每台相机仅承受 2 个并发 RTSP 拉流连接 (NVR ×1 + ZLMediaKit ×1)，永不超载掉线" }
    ]
  },
  thin_pc: {
    badge: "工位实时显示瘦客户端 (×20)",
    title: "20× 无风扇迷你主机 + 21.5寸显示器",
    desc: "VESA 背挂于工位显示器后方，全封闭铝合金被动散热防车间粉尘。开机自动全屏进入 Chrome/Edge Kiosk 页面，零本地 AI 算力维护负担。",
    specs: [
      { k: "固定静态 IP 段", v: "192.168.100.201 (#01工位) ~ 192.168.100.220 (#20工位)" },
      { k: "硬件解码与渲染机制", v: "Intel N100 核显硬解 WebRTC 720p 视频流 (<180ms 延迟) + HTML5 Canvas 25Hz 动态绘制检测框与步骤条" },
      { k: "故障隔离特性", v: "即使某工位显示器被工人关电，后台 AI 推理与网络 IO 声光报警依然 100% 正常工作" }
    ]
  },
  alarm_btn: {
    badge: "现场声光干预与人工确认终端 (×20)",
    title: "20× DC 24V 声光灯塔 & 物理消警按钮",
    desc: "安装于各工位支架醒目位置与操作员顺手处。平时绿灯常亮；一旦发生漏步或顺序错误，红灯高频闪烁并伴随蜂鸣器鸣叫，直至人工补做并按下物理按钮消警。",
    specs: [
      { k: "电气接口参数", v: "报警灯: DC 24V 共负极 (绿灯线 + 红灯/蜂鸣线)\n消警按钮: 22mm 金属蘑菇头自复位常开干接点 (NO)" },
      { k: "线缆敷设规格", v: "弱电箱至工位采用 RVV 3×0.75mm² (灯塔) + RVV 2×0.5mm² (按钮) 穿管敷设" },
      { k: "闭环审计留痕", v: "按下消警按钮精确记录毫秒级时间戳，自动计算“违规报警 -> 人工响应消警”处置耗时落库" }
    ]
  },
  admin_pc: {
    badge: "办公网管理审计终端",
    title: "质量管理与 SOP 配置终端",
    desc: "质量工程师或车间主管在办公室通过浏览器访问服务器管理网 IP，可视化划定 20 个工位的多边形 ROI 区域、查阅违规统计报表并在线回放 30 秒违规短视频。",
    specs: [
      { k: "访问方式与网段", v: "工厂办公网 10.10.x.x -> 访问 https://10.10.x.10 (Nginx 反向代理 FastAPI :8000)" },
      { k: "核心业务能力", v: "工位 ROI/螺孔点位可视化标定、班次违规率看板、带框抓拍图查看、前后15秒 MP4 切片点播与 Excel 导出" }
    ]
  }
};

document.querySelectorAll(".svg-node").forEach((node) => {
  node.addEventListener("click", () => {
    document.querySelectorAll(".svg-node").forEach((n) => n.classList.remove("active"));
    node.classList.add("active");
    const key = node.getAttribute("data-node");
    const d = deployNodeData[key];
    if (!d) return;
    document.getElementById("inspBadge").textContent = d.badge;
    document.getElementById("inspTitle").textContent = d.title;
    document.getElementById("inspDesc").textContent = d.desc;
    document.getElementById("inspSpecs").innerHTML = d.specs
      .map(
        (s) => `
      <div class="kv-item">
        <div class="kv-key">${s.k}</div>
        <div class="kv-val">${s.v.replace(/\n/g, "<br>")}</div>
      </div>`
      )
      .join("");
  });
});

// 3. 硬件端子级接线与 Modbus-TCP 状态联动模拟器
function setWiringState(mode) {
  document.querySelectorAll(".sim-btn").forEach((b) => b.classList.remove("active"));
  document.querySelector(`.sim-btn.${mode}`).classList.add("active");

  const relay0Text = document.getElementById("relay0Text");
  const relay1Text = document.getElementById("relay1Text");
  const di0Text = document.getElementById("di0Text");
  const lampGreen = document.getElementById("lampGreen");
  const lampRed = document.getElementById("lampRed");
  const lampRedLabel = document.getElementById("lampRedLabel");
  const btnCircle = document.getElementById("btnCircle");
  const btnStateText = document.getElementById("btnStateText");
  const wireGreen = document.getElementById("wireGreen");
  const wireRed = document.getElementById("wireRed");
  const wireDi = document.getElementById("wireDi");
  const consoleBox = document.getElementById("modbusConsole");

  if (mode === "normal") {
    relay0Text.textContent = "状态: 闭合 (ON)";
    relay0Text.setAttribute("fill", "#10b981");
    relay1Text.textContent = "状态: 断开 (OFF)";
    relay1Text.setAttribute("fill", "#64748b");
    di0Text.textContent = "输入: 0 (未按下)";
    di0Text.setAttribute("fill", "#64748b");

    lampGreen.setAttribute("fill", "#10b981");
    lampRed.setAttribute("fill", "#33181a");
    lampRedLabel.textContent = "红灯 + 85dB蜂鸣";
    lampRedLabel.setAttribute("fill", "#94a3b8");
    btnCircle.setAttribute("fill", "#1e293b");
    btnStateText.textContent = "常开干接点 (NO)";

    wireGreen.setAttribute("stroke", "#10b981");
    wireGreen.setAttribute("stroke-width", "3.5");
    wireGreen.classList.add("animated-flow");
    wireRed.setAttribute("stroke", "#475569");
    wireRed.setAttribute("stroke-width", "2");
    wireRed.classList.remove("animated-flow");
    wireDi.setAttribute("stroke", "#475569");
    wireDi.setAttribute("stroke-width", "2");
    wireDi.classList.remove("animated-flow");

    consoleBox.innerHTML = `
      <div class="hex-line"><span class="hex-ok">[当前链路状态]</span> 工位 #01 正常装配作业中 — 绿灯常亮 (Coil 0x0000 = 1, Coil 0x0001 = 0)</div>
      <div class="hex-line">Modbus-TCP TX -&gt; 192.168.100.51:502 : <span class="hex-highlight">00 01 00 00 00 08 01 0F 00 00 00 02 01 01</span> (功能码 0x0F 写双线圈: DO0=1, DO1=0)</div>
      <div class="hex-line">后台轮询守护协程 (50ms/次) 持续发送 0x02 读离散输入监听 DI_00 ~ DI_06 物理按钮...</div>
    `;
  } else if (mode === "alarm") {
    relay0Text.textContent = "状态: 断开 (OFF)";
    relay0Text.setAttribute("fill", "#64748b");
    relay1Text.textContent = "状态: 闭合 (ON!)";
    relay1Text.setAttribute("fill", "#ef4444");
    di0Text.textContent = "输入: 0 (等待人工按键)";
    di0Text.setAttribute("fill", "#fbbf24");

    lampGreen.setAttribute("fill", "#132a22");
    lampRed.setAttribute("fill", "#ef4444");
    lampRedLabel.textContent = "🚨 红灯爆闪 + 蜂鸣报警中!";
    lampRedLabel.setAttribute("fill", "#f87171");
    btnCircle.setAttribute("fill", "#1e293b");
    btnStateText.textContent = "等待按下消警...";

    wireGreen.setAttribute("stroke", "#475569");
    wireGreen.setAttribute("stroke-width", "2");
    wireGreen.classList.remove("animated-flow");
    wireRed.setAttribute("stroke", "#ef4444");
    wireRed.setAttribute("stroke-width", "3.8");
    wireRed.classList.add("animated-flow");
    wireDi.setAttribute("stroke", "#475569");
    wireDi.setAttribute("stroke-width", "2");
    wireDi.classList.remove("animated-flow");

    consoleBox.innerHTML = `
      <div class="hex-line"><span class="hex-warn">[SOP 违规报警触发!]</span> 检测到 #01 工位漏打 P4 螺孔即移出工件 -&gt; 状态机切换至 ALARM 态并锁定记录!</div>
      <div class="hex-line">Modbus-TCP TX -&gt; 192.168.100.51:502 : <span class="hex-warn">00 02 00 00 00 08 01 0F 00 00 00 02 01 02</span> (功能码 0x0F: DO0绿灯=0, DO1红灯蜂鸣=1)</div>
      <div class="hex-line">Modbus-TCP RX &lt;- 192.168.100.51:502 : <span class="hex-highlight">00 02 00 00 00 06 01 0F 00 00 00 02</span> (耗时 4.2ms 硬件继电器已吸合)</div>
      <div class="hex-line">同步动作: WebSocket 推送全屏红框指引 + 保存带框抓拍 JPG + 预约截取违规前后 15s MP4 视频流...</div>
    `;
  } else if (mode === "reset") {
    relay0Text.textContent = "状态: 恢复闭合 (ON)";
    relay0Text.setAttribute("fill", "#10b981");
    relay1Text.textContent = "状态: 释放断开 (OFF)";
    relay1Text.setAttribute("fill", "#64748b");
    di0Text.textContent = "输入: 1 (捕获上升沿!)";
    di0Text.setAttribute("fill", "#fbbf24");

    lampGreen.setAttribute("fill", "#10b981");
    lampRed.setAttribute("fill", "#33181a");
    lampRedLabel.textContent = "已消警静音 (恢复绿灯)";
    lampRedLabel.setAttribute("fill", "#34d399");
    btnCircle.setAttribute("fill", "#f59e0b");
    btnStateText.textContent = "按钮按下闭合 (≥100ms)";

    wireGreen.setAttribute("stroke", "#10b981");
    wireGreen.setAttribute("stroke-width", "3.5");
    wireGreen.classList.add("animated-flow");
    wireRed.setAttribute("stroke", "#475569");
    wireRed.setAttribute("stroke-width", "2");
    wireRed.classList.remove("animated-flow");
    wireDi.setAttribute("stroke", "#f59e0b");
    wireDi.setAttribute("stroke-width", "3.5");
    wireDi.classList.add("animated-flow");

    consoleBox.innerHTML = `
      <div class="hex-line"><span class="hex-highlight">[捕获物理按钮消警信号]</span> 轮询帧 RX &lt;- <span class="hex-highlight">00 03 00 00 00 04 01 02 01 01</span> (功能码 0x02: DI_00 bit0=1 持续 ≥100ms 防抖通过)</div>
      <div class="hex-line">立即下发消警恢复帧 TX -&gt; <span class="hex-ok">00 04 00 00 00 08 01 0F 00 00 00 02 01 01</span> (关闭红灯与蜂鸣器，恢复 DO0 绿灯常亮)</div>
      <div class="hex-line"><span class="hex-ok">[审计台账闭环落库]</span> PostgreSQL 更新事件 ALM-WS01: status=CLOSED, ack_latency=17.4s, 绑定 30s MP4 证据切片完成!</div>
    `;
  }
}

// 4. 20工位 IO 点位与 Modbus HEX 报文自动速查器
const stationSelect = document.getElementById("stationSelect");
for (let ws = 1; ws <= 20; ws++) {
  const opt = document.createElement("option");
  opt.value = ws;
  opt.textContent = `WS${String(ws).padStart(2, "0")} (#${String(ws).padStart(2, "0")}号装配工位)`;
  stationSelect.appendChild(opt);
}

function toHex2(n) {
  return n.toString(16).toUpperCase().padStart(2, "0");
}

function updateStationCalc() {
  const ws = parseInt(stationSelect.value, 10);
  let modIdx = 1;
  let ip = "192.168.100.51";
  let offset = 0;

  if (ws <= 7) {
    modIdx = 1;
    ip = "192.168.100.51";
    offset = ws - 1;
  } else if (ws <= 14) {
    modIdx = 2;
    ip = "192.168.100.52";
    offset = ws - 8;
  } else {
    modIdx = 3;
    ip = "192.168.100.53";
    offset = ws - 15;
  }

  const doGreen = offset * 2;
  const doRed = offset * 2 + 1;
  const diBtn = offset;
  const startHex = `00 ${toHex2(doGreen)}`;
  const alarmFrame = `00 01 00 00 00 08 01 0F ${startHex} 00 02 01 02`;

  document.getElementById("calcOutput").innerHTML = `
    <span class="calc-pill">归属模块: <strong style="color:#38bdf8">IO#${modIdx} (${ip}:502)</strong></span>
    <span class="calc-pill">绿灯端子: <strong style="color:#34d399">DO_${String(doGreen).padStart(2, "0")} (Coil 0x00${toHex2(doGreen)})</strong></span>
    <span class="calc-pill">红灯蜂鸣: <strong style="color:#f87171">DO_${String(doRed).padStart(2, "0")} (Coil 0x00${toHex2(doRed)})</strong></span>
    <span class="calc-pill">消警按钮: <strong style="color:#fbbf24">DI_${String(diBtn).padStart(2, "0")} (DI 0x00${toHex2(diBtn)})</strong></span>
    <span class="calc-pill">触发报警HEX: <strong style="color:#e2e8f0">${alarmFrame}</strong></span>
  `;
}
updateStationCalc();

// 5. 四平面数据流过滤交互
const planeNotes = {
  all: "<strong>[全局四平面解耦设计要点]</strong> 相机仅需维持 2 路 RTSP 输出（NVR + ZLMediaKit）；工位屏幕通过 WebRTC 直接解码相机原生 H.264 子码流，配合 WebSocket 推送的归一化坐标在前端 Canvas 完成画框，<strong>RTX 5090 全程 0 路 NVENC 视频重编码</strong>，彻底避开消费级显卡 8~12 路编码会话锁死限制。",
  media: "<strong>[① 实时媒体流平面]</strong> 协议栈：<code>RTSP over TCP (:554)</code> -&gt; <code>WebRTC DTLS/SRTP (:8000)</code>。总上行带宽：NVR 80Mbps + ZLMediaKit 100Mbps；工位下行总带宽：20 × 1Mbps = 20Mbps。工位端 N100 硬解端到端画面延迟稳定在 <strong>120~180ms</strong>。",
  meta: "<strong>[② AI 结构化元数据流平面]</strong> 协议栈：<code>DeepStream C++ Probe</code> -&gt; <code>ZeroMQ IPC (500 msg/s)</code> -&gt; <code>SOP 状态机</code> -&gt; <code>WebSocket JSON (25Hz/工位)</code>。单包仅 ~1.2KB，相比重编码推视频流节省 99% CPU/NVENC 开销，画框同步延迟 &lt; 15ms。",
  ctrl: "<strong>[③ 工业硬件控制流平面]</strong> 协议栈：<code>Modbus-TCP (TCP Port 502)</code>。异步守护进程维护与 3 台网络 IO 模块（.51/.52/.53）的常驻连接，违规报警写 DO 线圈耗时 <strong>&lt; 10ms</strong>；20Hz 轮询读 DI 离散输入捕获物理复位按钮上升沿（100ms 防抖）。",
  evid: "<strong>[④ 违规取证持久化流平面]</strong> 平时零磁盘写入消耗；仅在触发 SOP 违规瞬间保存 1 张 OSD 标注快照 JPG，并回调 ZLMediaKit 内存环形 GOP 缓存截取<strong>违规前 15 秒 + 违规后 15 秒 H.264 MP4</strong>，与响应消警耗时一并写入 PostgreSQL 审计表。"
};

function filterPlane(plane, btn) {
  document.querySelectorAll(".plane-tab").forEach((t) => t.classList.remove("active"));
  btn.classList.add("active");
  document.querySelectorAll(".flow-group").forEach((g) => {
    if (plane === "all" || g.getAttribute("data-plane") === plane) {
      g.classList.remove("dimmed");
    } else {
      g.classList.add("dimmed");
    }
  });
  document.getElementById("planeSummary").innerHTML = planeNotes[plane];
}

// 6. 通信协议报文 Tab 切换与一键复制
function switchProto(id, btn) {
  document.querySelectorAll(".proto-tab").forEach((t) => t.classList.remove("active"));
  document.querySelectorAll(".proto-pane").forEach((p) => p.classList.remove("active"));
  btn.classList.add("active");
  document.getElementById(`pane-${id}`).classList.add("active");
}

function copyCode(preId, btn) {
  const text = document.getElementById(preId).innerText;
  navigator.clipboard.writeText(text).then(() => {
    const old = btn.textContent;
    btn.textContent = "已复制 ✓";
    setTimeout(() => {
      btn.textContent = old;
    }, 1500);
  });
}
