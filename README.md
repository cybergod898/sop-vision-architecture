# 20工位 AI 视觉 SOP 合规检测与声光报警系统 · 技术架构规范站点

本项目为 **20路实时视频流大动作装配 SOP 合规检测、屏幕指引与工业声光留痕系统** 的交互式技术架构规范静态站点（纯原生 HTML5 / CSS3 / SVG / JS，零外部构建依赖，支持直接托管至 **GitHub Pages** 访问）。

## 核心内容模块

1. **01 实景感知建模**：基于 90° 垂直正俯拍工位的五区 ROI 电子围栏、`YOLO11s-det + YOLO11s-pose` 双模型手物协同与单应性变换（Homography）防移位建模（内置一键切换**脱敏工程蓝图模式**）。
2. **02 系统物理部署拓扑图**：中心弱电机房（利旧 RTX 5090 核心主机 + RAID5 独立 NVR）、车间分段弱电箱（PoE+ 交换机 + 3×16DI/16DO Modbus-TCP 模块）与 20× 标准工位单元的全局物理拓扑及 IP 规划。
3. **03 硬件端子级电气连接**：明纬 DC 24V 电源、Modbus-TCP 网络 IO 模块、红绿声光报警灯塔及物理自复位消警按钮的真实端子回路，内置 **Modbus 十六进制帧交互模拟器** 与 **20工位寄存器地址速查器**。
4. **04 容器化软件分层架构**：Ubuntu 24.04 + Docker 六容器解耦结构与 DeepStream 9.2 (`sm_120`) NVMM 显存零拷贝流水线。
5. **05 四平面全链路数据流向**：实时媒体流、AI 结构化元数据流、工业硬件控制流、违规取证存储流四平面过滤视图。
6. **06 模块间通信协议规范**：`RTSP over TCP`、`WebRTC WHEP`、`ZeroMQ IPC`、`WebSocket JSON`、`Modbus-TCP (:502)` 字节级报文规范与一键复制。

## 发布到 GitHub Pages

```bash
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

推送后进入 GitHub 仓库 **Settings -> Pages**，在 **Build and deployment -> Source** 中选择 **GitHub Actions**（或 `Deploy from a branch -> main / /(root)`），即可通过 `https://<你的用户名>.github.io/<仓库名>/` 在线访问。

> **隐私提示**：若目标为公开（Public）仓库且不希望展示车间实拍底图，可在推送前删除 `assets/workstation_topdown.jpg`，页面将自动启用内置的纯矢量脱敏工程蓝图模式。
