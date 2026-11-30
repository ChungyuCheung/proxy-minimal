# proxy-minimal (`cy-fast` v2.0.0)

专为 **AI 重度使用与日常无感分流** 设计的跨客户端极速防封配置集，全项目统一采用 **`cy-fast` 极简白名单绕过架构**：
**中国大陆与自定义内网域名统一走 DHCP 系统 DNS 直连 + 高频更新中国 GeoIP 网段直连 + 其余一切流量 100% 走单一固定纯净出口**。无需手工追更繁琐易漏的 AI / 验证 / 支付域名列表，任何新增海外服务天然全链路走同一出口 IP。

## 客户端订阅链接（v2.0.0）

| 终端客户端 | 配置文件 | 远程订阅链接 |
| :--- | :--- | :--- |
| **Mihomo 系列**（Bettbox / Clash Verge Rev / Mihomo Party / FlClash 等） | `mihomo/cy-fast.js` | `https://raw.githubusercontent.com/ChungyuCheung/proxy-minimal/main/mihomo/cy-fast.js` |
| **Shadowrocket（小火箭）** | `shadowrocket/cy-fast.conf` | `https://raw.githubusercontent.com/ChungyuCheung/proxy-minimal/main/shadowrocket/cy-fast.conf` |

---

## 核心设计特性

1. **大陆与自定义内网统一走 DHCP DNS**：中国大陆域名与手工填写的内网域名名单（如 `huitone.com`、`lan`、`local`、`internal`、`home.arpa`）强制锁定当前网卡 DHCP 下发的 `system` DNS 解析并返回真实 IP，精准匹配内网主机与同省最近 CDN。
2. **内网全网段满速直连**：完整覆盖 `10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`、`100.64.0.0/10`（CGNAT / 异地组网）等私有保留网段直连与 TUN 绕行。
3. **高频自动更新的中国域名与 GeoIP 源**：
   * **Mihomo 端**：接入 GitHub 每日自动编译构建的 [`MetaCubeX/meta-rules-dat`](https://github.com/MetaCubeX/meta-rules-dat)（`.mrs` 二进制规则集 + 底层 GeoX 数据库 24 小时自动更新）。
   * **Shadowrocket 端**：接入 GitHub 每 6 小时自动构建更新的 [`Loyalsoldier/surge-rules`](https://github.com/Loyalsoldier/surge-rules)（`direct.txt` 大陆域名集 + `cncidr.txt` 大陆 IP 段）与 `MetaCubeX` 私网规则集。
4. **非大陆流量 100% 走代理（零漏网）**：摒弃永远写不完的 AI 域名白名单；所有 IP 规则均强制携带 `no-resolve`，未知及海外域名零本地 DNS 等待，直接加密交由代理节点远端解析，彻底杜绝 AI 主站、前端静态资源、人机验证（Turnstile / hCaptcha / Arkose）或支付风控（Stripe / PayPal）因新增域名而漏网直连。
5. **DNS / WebRTC / QUIC 全链路防漏**：代理域名本地采用 Fake-IP 隔离并劫持明文 `53` 端口 DNS；精准拦截海外 WebRTC `STUN` 探测（`UDP 3478 / 5349 / 19302` 及 `stun.*`）与海外 `QUIC`（`UDP 443`），同时完整保留国内网站原生 QUIC 与语音视频直连体验。
6. **全局严禁 IPv6 绕行**：客户端内核、DNS `AAAA` 解析及公网 `IP-CIDR6` 路由三层关闭/阻断 IPv6，彻底消除双栈网络下真实公网 IPv6 泄露风险。

---

## 使用与手工自定义指南

### 1. Mihomo 系列客户端（桌面端 / Android）
1. 在客户端的 **覆写 / 脚本（Override / Script）** 中新建远程 JavaScript 脚本并启用：
   `https://raw.githubusercontent.com/ChungyuCheung/proxy-minimal/main/mihomo/cy-fast.js`
2. 进入 **代理** 面板的 `Proxy` 组，**手动选定 1 个干净的美/日原生或家宽节点** 长期固定使用（脚本已自动剔除港/澳/中/俄及流量提示节点，且禁用自动测速切 IP）。
3. **手工添加内网域名/网段**：编辑脚本顶部的 `USER_CONFIG.internalDomains`（如新增 `"+.corp.lan"`）或 `USER_CONFIG.internalCidrs` 数组即可。
4. **验证生效**：终端执行 `nslookup nas.huitone.com` 返回真实内网 IP，访问任意浏览器泄露检测页无国内 DNS、WebRTC 或 IPv6 暴露即表示生效。

### 2. Shadowrocket（iOS / macOS）
1. 在 **配置** 页点击右上角 **+**，粘贴以下链接下载并启用配置：
   `https://raw.githubusercontent.com/ChungyuCheung/proxy-minimal/main/shadowrocket/cy-fast.conf`
2. 回到 **首页**，**手动选定 1 个干净的美/日原生或家宽节点** 长期固定使用（无策略组，代理流量直接跟随首页选中节点）。
3. **手工添加内网域名**：在本地配置副本的 `[General]`（`skip-proxy` / `always-real-ip`）、`[Rule]` 第 1 节与 `[Host]` 中同步添加对应内网域名后缀即可。
4. **外挂模块支持**：已默认保留最小化 `[MITM]`（`enable = true`、`h2 = true`），首次配合天气/定位等外部模块使用时，请在 **配置 → `cy-fast.conf` → HTTPS 解密** 中确认已生成并信任本机 CA 证书。
