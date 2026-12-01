# proxy-minimal (`cy-fast` v2.0.0)

跨客户端通用极速分流与防泄露配置集，全项目统一采用 **`cy-fast` 白名单绕过架构**：
**中国大陆与自定义直连/内网域名统一走 DHCP 系统 DNS 直连 + 高频更新中国 GeoIP 网段直连 + 其余非大陆流量一律走单一固定代理出口**。规则精简、零本地跨国 DNS 阻塞，无需手工维护冗长的海外域名列表。

## 客户端订阅链接（v2.0.0）

| 终端客户端 | 配置文件 | 远程订阅链接 |
| :--- | :--- | :--- |
| **Mihomo 系列**（Bettbox / Clash Verge Rev / Mihomo Party / FlClash 等） | `mihomo/cy-fast.js` | `https://raw.githubusercontent.com/ChungyuCheung/proxy-minimal/main/mihomo/cy-fast.js` |
| **Shadowrocket（小火箭）** | `shadowrocket/cy-fast.conf` | `https://raw.githubusercontent.com/ChungyuCheung/proxy-minimal/main/shadowrocket/cy-fast.conf` |

---

## 核心特性

1. **大陆与自定义域名统一走 DHCP DNS**：中国大陆域名与手工填写的自定义/内网域名名单（如 `huitone.com`、`huinor.com`、`synology.me`、`lan`、`local`、`internal`、`home.arpa`）统一使用当前网络 DHCP 下发的 `system` DNS 解析并返回真实 IP，精准匹配内网主机与本地最近 CDN。
2. **内网全网段满速直连**：完整覆盖 `10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`、`100.64.0.0/10`（CGNAT / 异地组网）等私有保留网段直连与 TUN 路由绕行。
3. **高频自动更新的中国域名与 GeoIP 源**：
   * **Mihomo 端**：接入 GitHub 每日自动编译构建的 [`MetaCubeX/meta-rules-dat`](https://github.com/MetaCubeX/meta-rules-dat)（`.mrs` 二进制规则集 + 底层 GeoX 数据库每 24 小时自动更新）。
   * **Shadowrocket 端**：接入 GitHub 每 6 小时自动构建更新的 [`Loyalsoldier/surge-rules`](https://github.com/Loyalsoldier/surge-rules)（`direct.txt` 大陆域名集 + `cncidr.txt` 大陆 IP 段）与 `MetaCubeX` 私网规则集。
4. **非大陆流量全量走代理（零漏网、零阻塞）**：所有 IP 规则强制携带 `no-resolve`，未知及海外域名不做本地 DNS 解析等待，直接加密交由代理节点远端解析，避免因规则库未收录新域名而漏网直连。
5. **DNS / WebRTC / QUIC 全链路防漏**：代理域名本地采用 Fake-IP 隔离并劫持明文 `53` 端口 DNS；精准阻断海外 WebRTC `STUN` 探测（`UDP 3478 / 5349 / 19302` 及 `stun.*`）与海外 `QUIC`（`UDP 443`），同时保留国内网站原生 QUIC 与语音视频直连体验。
6. **全局关闭 IPv6**：客户端内核、DNS `AAAA` 解析及公网 `IP-CIDR6` 路由多层关闭/阻断 IPv6，防止双栈网络下真实公网 IPv6 绕行泄露。

---

## 快速上手

### 1. Mihomo 系列客户端（桌面端 / Android）
1. 在客户端的 **覆写 / 脚本（Override / Script）** 中新建远程 JavaScript 脚本并启用：
   `https://raw.githubusercontent.com/ChungyuCheung/proxy-minimal/main/mihomo/cy-fast.js`
2. 进入 **代理** 面板的 `Proxy` 组，**手动选定 1 个稳定节点** 固定使用（脚本已自动过滤机场提示信息与特殊地区节点，并关闭自动测速切换）。

### 2. Shadowrocket（iOS / macOS）
1. 在 **配置** 页点击右上角 **+**，粘贴以下链接下载并启用配置：
   `https://raw.githubusercontent.com/ChungyuCheung/proxy-minimal/main/shadowrocket/cy-fast.conf`
2. 回到 **首页**，**手动选定 1 个稳定节点** 固定使用（无复杂策略组，代理流量直接跟随首页选中节点）。
3. **外挂模块支持**：已默认保留最小化 `[MITM]`（`enable = true`、`h2 = true`），首次配合天气/定位等模块使用时，请在 **配置 → `cy-fast.conf` → HTTPS 解密** 中确认已生成并信任本机 CA 证书。

---

## 如何添加自定义直连域名

### 1. Mihomo（`mihomo/cy-fast.js`）
只需修改脚本顶部的 **`USER_CONFIG.internalDomains`** 数组 **1 处**（同时适用于内网私有域名与需要强制直连的普通公网域名）：
```js
const USER_CONFIG = {
  internalDomains: [
    "+.huitone.com",
    "+.example.com", // 新增自定义直连域名（支持写 "example.com" 或 "+.example.com"）
    "+.lan",
    "+.local",
    "+.internal",
    "+.home.arpa"
  ],
  // ...
};
```
保存后脚本会自动为其生成置顶 `DIRECT` 规则、锁定 DHCP `system` DNS 解析并返回真实 IP。

### 2. Shadowrocket（`shadowrocket/cy-fast.conf`）
* **普通公网域名直连**（仅需绕过代理）：在 `[Rule]` 第 1 节新增 **1 行**即可（直连流量默认已走 DHCP `system` DNS）：
  ```ini
  DOMAIN-SUFFIX,example.com,DIRECT
  ```
* **内网私有域名直连**（如 NAS / 企业内网域名，需绕过 TUN 与 Fake-IP 返回私有网段真实 IP）：同步补充 **3 处**：
  1. `[General]` 的 `skip-proxy` 与 `always-real-ip` 末尾追加 `, *.example.lan`
  2. `[Rule]` 第 1 节新增 `DOMAIN-SUFFIX,example.lan,DIRECT`
  3. `[Host]` 新增 `example.lan = server:system` 与 `*.example.lan = server:system`
