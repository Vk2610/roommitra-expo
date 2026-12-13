const fs = require('node:fs');
const path = require('node:path');
const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');

const RELEASE_NETWORK_SECURITY_CONFIG = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
</network-security-config>
`;

const DEBUG_NETWORK_SECURITY_CONFIG = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="true">10.0.2.2</domain>
    <domain includeSubdomains="true">localhost</domain>
    <domain includeSubdomains="true">127.0.0.1</domain>
  </domain-config>
  <!-- Permit local 192.168.x.x LAN GraphQL hosts in debug builds only -->
  <base-config cleartextTrafficPermitted="true" />
</network-security-config>
`;

function writeXmlConfig(projectRoot, variant, content) {
  const xmlDir = path.join(projectRoot, 'android', 'app', 'src', variant, 'res', 'xml');
  fs.mkdirSync(xmlDir, { recursive: true });
  fs.writeFileSync(path.join(xmlDir, 'network_security_config.xml'), content, 'utf8');
}

module.exports = function withAndroidNetworkSecurityConfig(config) {
  config = withAndroidManifest(config, mod => {
    const application = mod.modResults.manifest.application?.[0];
    if (application) {
      application.$['android:networkSecurityConfig'] = '@xml/network_security_config';
    }
    return mod;
  });

  config = withDangerousMod(config, [
    'android',
    mod => {
      const projectRoot = mod.modRequest.projectRoot;
      writeXmlConfig(projectRoot, 'main', RELEASE_NETWORK_SECURITY_CONFIG);
      writeXmlConfig(projectRoot, 'debug', DEBUG_NETWORK_SECURITY_CONFIG);
      return mod;
    },
  ]);

  return config;
};
