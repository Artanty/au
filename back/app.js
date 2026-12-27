// VDS deploy entry: serf's systemd unit runs `node app.js` from the slot root
// (serf deploy_v2.yml, node slim variant). tsc compiles to dist/ — this shim
// just hands off to the real built entry.
require('./dist/app.js');
