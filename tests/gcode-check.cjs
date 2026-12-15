const assert = require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../public/gcode-check.js'),'utf8').split('\n(()=>{')[0];
const context=vm.createContext({});vm.runInContext(source,context);
const tests=[
  [
    "M104 S300",
    1
  ],
  [
    "M109 R300",
    1
  ],
  [
    "M104S300",
    1
  ],
  [
    "M0104 S300",
    1
  ],
  [
    "N42 M104 S300*99",
    1
  ],
  [
    "M104 S210\rM109 S300",
    1
  ],
  [
    "M104 S2e2",
    1
  ],
  [
    "M104 S2e3",
    1
  ],
  [
    "M104 S210 S300",
    2
  ],
  [
    "M104 S210 R220",
    1
  ],
  [
    "M104 S210 T1",
    1
  ],
  [
    "M104 S210 T0",
    0
  ],
  [
    "M104 S-1",
    1
  ],
  [
    "M104 S{temp}",
    1
  ],
  [
    "M140 S90",
    1
  ],
  [
    "M190 R70",
    1
  ],
  [
    "M104 S0\nM109 S210\nM190 S60",
    0
  ],
  [
    "; M104 S300\nM109 S210",
    0
  ],
  [
    "START_PRINT EXTRUDER_TEMP=300 BED_TEMP=60",
    1
  ],
  [
    "SET_HEATER_TEMPERATURE HEATER=extruder TARGET=300",
    1
  ],
  [
    "G20",
    1
  ],
  [
    "M302 S0",
    1
  ],
  [
    "M104 S210 M109 S300",
    1
  ]
];
for(const [input,expected] of tests)assert.equal(context.inspectGcode(input).count,expected,input);
assert.ok(context.inspectGcode('PRINT_START').unknown.length);
assert.equal(context.inspectGcode('G28').seen,0);
console.log('PASS '+(tests.length+2)+' thermal preflight tests');
