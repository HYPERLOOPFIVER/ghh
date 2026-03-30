const fs = require('fs');
const target = 'c:\\\\Users\\\\itss P\\\\Desktop\\\\Confidentials\\\\LifeNet\\\\ZIVANTE\\\\frontend\\\\app\\\\(user)\\\\medicines.tsx';
let content = fs.readFileSync(target, 'utf8');

// Fix toggleLocationMode
const stateStr = "const [useCurrentLocation, setUseCurrentLocation] = useState(true);";
if (content.includes(stateStr)) {
  content = content.split(stateStr).join(
    stateStr + "\\n  const toggleLocationMode = () => setUseCurrentLocation(!useCurrentLocation);"
  );
} else {
  console.log("Could not find setting current location");
}

// Fix invalid routing
const oldRoute = "router.push('/(user)/orders')";
if (content.includes(oldRoute)) {
  content = content.split(oldRoute).join("router.push('/bookings')");
} else {
  console.log("Could not find /orders route");
}

fs.writeFileSync(target, content, 'utf8');
console.log("Fixed toggleLocationMode and routing");
