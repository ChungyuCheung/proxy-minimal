/**
 * ===================================================================
 * 脚本名称：cy-fast.js
 * 版本号  ：v2.0.0
 * 作者    ：ChungyuCheung
 * 更新时间：2026-12-01 10:16 UTC+8
 * 脚本介绍：Mihomo 极速零阻塞全局覆写脚本。中国大陆与自定义内网/直连域名统一使用
 *           DHCP 下发的系统 DNS 解析并直连，集成每日自动更新的高频中国 GeoIP /
 *           GeoSite 规则集；非大陆与非内网流量一律走单一固定 Proxy 出口远端解析，
 *           内置全局禁 IPv6、DNS 与 WebRTC 防泄露。
 * 适用终端：Bettbox / Clash Verge Rev / Mihomo Party / FlClash 等 Mihomo 内核客户端
 * 仓库地址：https://github.com/ChungyuCheung/proxy-minimal
 * ===================================================================
 */

// ==================== 用户手工配置区 ====================
const USER_CONFIG = {
  // 1. 自定义直连 / 内网域名名单（统一使用当前网络 DHCP 下发的系统 DNS 解析并直连）
  //    可手工增删，支持填写 "example.com" 或 "+.example.com"（自动匹配根域及所有子域）
  internalDomains: [
    "+.huitone.com",
    "+.huinor.com",
    "+.synology.me",
    "+.lan",
    "+.local",
    "+.internal",
    "+.home.arpa"
  ],

  // 2. 内网与保留私有网段（强制直连，不走代理）
  internalCidrs: [
    "10.0.0.0/8",
    "172.16.0.0/12",
    "192.168.0.0/16",
    "100.64.0.0/10",
    "127.0.0.0/8",
    "169.254.0.0/16"
  ],

  // 3. GitHub 加速前缀（规则集默认经 Proxy 自动更新，通常留空即可）
  ghProxy: ""
};
// ========================================================

function main(config) {
  if (!config || typeof config !== "object") return config;

  // 规范化用户手工填写的内网域名（去重并统一提取裸域与 +. 通配格式）
  const normalizedInternalRoots = Array.from(
    new Set(
      (USER_CONFIG.internalDomains || [])
        .map((d) => String(d).trim().replace(/^\+\.|^\*\.|^\./, ""))
        .filter(Boolean)
    )
  );
  const internalWildcards = normalizedInternalRoots.map((d) => `+.${d}`);

  // 1. 全局关闭 IPv6，防止双栈环境下 IPv6 绕行代理泄露真实公网地址
  config.ipv6 = false;
  if (config.tun && typeof config.tun === "object") {
    config.tun.ipv6 = false;
    config.tun["dns-hijack"] = ["any:53", "tcp://any:53"];
  }

  // 2. 极简单一固定纯净出口：自动过滤高风控地区与机场信息节点，严禁自动测速切 IP
  const proxies = Array.isArray(config.proxies) ? config.proxies : [];
  const allProxyNames = proxies.map((p) => p.name).filter(Boolean);
  const excludeRegex = /香港|HK|Hong\s?Kong|澳门|澳門|MO|Macau|中国|中國|CN|China|俄罗斯|俄羅斯|RU|Russia|剩余|剩餘|到期|官网|官網|重置|流量|套餐|邀请|邀請|公告|客服|订阅|訂閱/i;
  let cleanProxies = allProxyNames.filter((name) => !excludeRegex.test(name));
  if (cleanProxies.length === 0) {
    cleanProxies = allProxyNames.length > 0 ? allProxyNames : ["DIRECT"];
  }

  config["proxy-groups"] = [
    {
      name: "Proxy",
      type: "select",
      proxies: cleanProxies
    }
  ];

  // 3. 域名嗅探（仅用于 TUN 模式下识别真实 IP 流量的 TLS/HTTP 域名以精准命中直连规则，不篡改目标地址）
  config.sniffer = {
    enable: true,
    "force-dns-mapping": true,
    "parse-pure-ip": true,
    "override-destination": false,
    sniff: {
      HTTP: { ports: [80, "8080-8880"] },
      TLS: { ports: [443, 8443] }
    },
    "skip-domain": [
      ...internalWildcards,
      "Mijia Cloud",
      "+.push.apple.com"
    ]
  };

  // 4. 防泄露 DNS 架构：
  //    - 中国大陆与自定义内网域名统一锁定 system（当前网卡 DHCP 下发的 DNS IP）解析并返回真实 IP
  //    - 其余所有非大陆域名 0ms 返回 Fake-IP，建连时将域名加密直传 Proxy 节点远端解析（零本地海外 DNS 泄露）
  const nameserverPolicy = {
    "rule-set:private_domain": "system",
    "rule-set:cn_domain": "system"
  };
  internalWildcards.forEach((wildcard) => {
    nameserverPolicy[wildcard] = "system";
  });

  config.dns = {
    enable: true,
    ipv6: false,
    "prefer-h3": false,
    "use-system-hosts": true,
    "cache-algorithm": "arc",
    "enhanced-mode": "fake-ip",
    "fake-ip-range": "198.18.0.1/16",
    "fake-ip-filter-mode": "blacklist",
    "respect-rules": false,
    "fake-ip-filter": [
      ...internalWildcards,
      "localhost",
      "rule-set:private_domain",
      "rule-set:cn_domain",
      "localhost.ptlogin2.qq.com",
      "+.msftconnecttest.com",
      "+.msftncsi.com",
      "ntp.*.com",
      "time.*.com"
    ],
    // 引导 DNS（仅用于解析下方加密 DoH 域名本身）
    "default-nameserver": ["223.5.5.5", "119.29.29.29"],
    // 代理节点服务器域名解析（优先使用 DHCP 系统 DNS，附公共 DNS 兜底防断连）
    "proxy-server-nameserver": ["system", "223.5.5.5", "119.29.29.29"],
    // 直连出站统一锁定 DHCP 下发的系统 DNS
    "direct-nameserver": ["system"],
    // 兜底远程 DNS 强制走 Proxy 隧道加密查询，杜绝向本地运营商泄露任何海外域名
    nameserver: [
      "https://1.1.1.1/dns-query#Proxy",
      "https://8.8.8.8/dns-query#Proxy"
    ],
    "nameserver-policy": nameserverPolicy
  };

  // 5. 高频自动更新的 GeoX 数据库与 .mrs 二进制规则集（采用 GitHub 每日自动构建的 MetaCubeX/meta-rules-dat）
  const prefix = USER_CONFIG.ghProxy || "";
  config["geo-auto-update"] = true;
  config["geo-update-interval"] = 24;
  config["geox-url"] = {
    geoip: `${prefix}https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/geoip.dat`,
    geosite: `${prefix}https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/geosite.dat`,
    mmdb: `${prefix}https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/country.mmdb`,
    asn: `${prefix}https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/GeoLite2-ASN.mmdb`
  };

  const mrsCommon = {
    type: "http",
    format: "mrs",
    interval: 86400,
    proxy: "Proxy"
  };

  config["rule-providers"] = {
    private_domain: {
      ...mrsCommon,
      behavior: "domain",
      url: `${prefix}https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/private.mrs`,
      path: "./ruleset/private_domain.mrs"
    },
    private_ip: {
      ...mrsCommon,
      behavior: "ipcidr",
      url: `${prefix}https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geoip/private.mrs`,
      path: "./ruleset/private_ip.mrs"
    },
    cn_domain: {
      ...mrsCommon,
      behavior: "domain",
      url: `${prefix}https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/cn.mrs`,
      path: "./ruleset/cn_domain.mrs"
    },
    cn_ip: {
      ...mrsCommon,
      behavior: "ipcidr",
      url: `${prefix}https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geoip/cn.mrs`,
      path: "./ruleset/cn_ip.mrs"
    }
  };

  // 6. 组装内网直连规则
  const internalDomainRules = normalizedInternalRoots.map(
    (domain) => `DOMAIN-SUFFIX,${domain},DIRECT`
  );
  const internalCidrRules = (USER_CONFIG.internalCidrs || []).map(
    (cidr) => `IP-CIDR,${cidr},DIRECT,no-resolve`
  );

  // 7. 极简白名单绕过分流规则：
  //    仅放行「自定义/内网 + 中国大陆域名与 IP」直连，其余一切流量 100% 走 Proxy（杜绝新增海外域名漏网）
  config.rules = [
    // (1) 手工内网域名、内网私有网段与本地回环直连
    ...internalDomainRules,
    ...internalCidrRules,
    "RULE-SET,private_domain,DIRECT",
    "RULE-SET,private_ip,DIRECT,no-resolve",
    "IP-CIDR6,::1/128,DIRECT,no-resolve",
    "IP-CIDR6,fc00::/7,DIRECT,no-resolve",
    "IP-CIDR6,fe80::/10,DIRECT,no-resolve",

    // (2) 中国大陆域名与高频更新中国 GeoIP 网段直连（IP 规则强制 no-resolve，零本地 DNS 阻塞）
    "RULE-SET,cn_domain,DIRECT",
    "RULE-SET,cn_ip,DIRECT,no-resolve",
    "GEOIP,CN,DIRECT,no-resolve",

    // (3) 防漏加固：阻断公网 IPv6 绕行、海外 WebRTC (STUN) 探测与海外 QUIC (UDP 443) 泄露
    "IP-CIDR6,::/0,REJECT,no-resolve",
    "DOMAIN-REGEX,^stun[0-9]?\\.,REJECT",
    "AND,((NETWORK,UDP),(OR,((DST-PORT,3478),(DST-PORT,5349),(DST-PORT,19302-19309)))),REJECT",
    "AND,((NETWORK,UDP),(DST-PORT,443)),REJECT",

    // (4) 其余所有域名与流量一律走单一固定出口 Proxy（远端解析）
    "MATCH,Proxy"
  ];

  return config;
}
