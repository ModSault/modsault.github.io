// This file redraws everything except the map on a change. Not super optimal but easy to code

// Notes:
//   index 0: On-foot spawn -> Arrow red
//   index 1: Arwing spawn into -> Arrow Blue
//   index 2: Landmaster spawn into -> Arrow Green
//   index 3: ---
//   index 4: Generic Vehicle Spawn -> Arrow Orange
//   index 5: ---
//   index 6: Weapon Spawn -> Cylinder Red
//   index 7: ---
//   index 8: Powerup Spawn -> Cylinder Green
//   index 9: ---
//   index 10: Vehicle Powerup Spawn -> Cylinder Blue
//   index 11: Crown Spawns -> Cylinder Yellow
//   index 12+: Custom Spawn -> Cylinder Black

var AllSpawnedObjects = [];
var AllObjectsToLookAt = [];
const SpawnVisuals = [
  { render: true, color: 0xFF0000, scale: [1, 1, 1] }, // on-foot spawn
  { render: true, color: 0x0000FF, scale: [5, 5, 3] }, // Player as Arwing/Wolfen
  { render: true, color: 0x00FF00, scale: [5, 5, 2.5] }, // Player as Landmaster
  { render: false },
  { render: true, color: 0xFFA500, scale: [5, 5, 2] }, // Vehicle Spawn
  { render: false },
  { render: true, color: 0xFF0000, scale: [1, 1.2, 1] }, // On-foot weapon
  { render: false },
  { render: true, color: 0x00FF00, scale: [1.5, 1, 1.5] }, // On-foot Power up
  { render: false },
  { render: true, color: 0x0000FF, scale: [5, 1, 5] }, // Vehicle Power up
  { render: true, color: 0xFFFF00, scale: [1, 0.5, 1] }, // Crown Spawn
  { render: true, color: 0x202020, scale: [2, 2, 2] }, // Custom Spawn
]
function ensureSpawnVisualsIsCorrectSize() {
  SpawnVisuals.splice(AllSpawnData.length);
  while (SpawnVisuals.length < AllSpawnData.length) {
    SpawnVisuals.push({
      render: true,
      color: 0x202020,
      scale: [2, 2, 2]
    });
  }
}
function toggleRenderIndex(index, checked) {
  SpawnVisuals[index].render = checked;
  makeAllShapesFromScratch();

  // update on screen info for rendering
  const strHelp = index.toString(10).padStart(2, "0");
  document.getElementById(`3DKey_LeftSide_Open_${strHelp}`).style.display = checked ? "" : "none";
  document.getElementById(`3DKey_LeftSide_Crossed_${strHelp}`).style.display = !checked ? "" : "none";
  document.getElementById(`3DKey_${strHelp}`).checked = checked;
}

var currentMap = null;
var scene = null;
var renderer = null;
var camera = null;
var controls = null;
var gridHelper = null;
var isLoadingMap = false;
var forceRedoLookingAt = true;
var resizeTimeout = resizeTimeout = setTimeout(() => {}, 10);

// Handle window resize. The ThreeJS window kept on messing with the website layout and this strange solution is what I got to work
function resizeThreeJSHandler() {
  renderer.setSize(0, 0, true);
  clearTimeout(resizeTimeout);
  resizeTimeout = setTimeout(() => {
    const container = document.getElementById('ThreeJsDisplay');
    const width = container.getBoundingClientRect().width;
    const height = container.getBoundingClientRect().height;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, true);
  }, 250);
}
function makeThreeJSWindow() {
  const container = document.getElementById('ThreeJsDisplay');
  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(75, container.getBoundingClientRect().width / container.getBoundingClientRect().height, 0.1, 100000);
  resetCamera();

  renderer = new THREE.WebGLRenderer();
  renderer.setSize(container.getBoundingClientRect().width, container.getBoundingClientRect().height, false);
  container.prepend(renderer.domElement);

  controls = new PointerLockControls(camera, document.body);
  renderer.domElement.addEventListener('click', () => { controls.lock(); });
  const keys = {};
  document.addEventListener('keydown', (event) => {
    if (controls.isLocked) {
      event.preventDefault();
      keys[event.code] = true;
    }
  });
  document.addEventListener('keyup', (event) => { keys[event.code] = false; });

  const light = new THREE.PointLight( 0xffffffff, 3, 0, 0.1 );
  scene.add( light );

  // Have basic map of just a grid
  const size = 600;
  const divisions = 600;
  gridHelper = new THREE.GridHelper(size, divisions, 0xffffff, 0x555555);
  gridHelper.renderOrder = 0;
  gridHelper.material.depthTest = false;
  scene.add(gridHelper);

  let firstFrameRendered = false;
  let prevCameraPosition = new THREE.Vector3();
  let prevCameraRotation = new THREE.Euler();
  const animate = () => {
    if (!firstFrameRendered) {
      firstFrameRendered = true;
      ensureSpawnVisualsIsCorrectSize();
      makeAllShapesFromScratch();
      showAllKeysIn3DViewer();
      document.getElementById("ThreeJSRenderedCheckMark").checked = true;
    }

    requestAnimationFrame(animate);

    // move light with you
    light.position.copy(camera.position);

    // WASD movement (thanks chatGPT)
    let moveSpeed = 1;
    const direction = new THREE.Vector3();
    if (keys['ShiftLeft'] || keys['ShiftRight']) moveSpeed = 3;
    if (keys['KeyV']) moveSpeed = 20;
    if (keys['KeyW']) direction.z += moveSpeed;
    if (keys['KeyS']) direction.z -= moveSpeed;
    if (keys['KeyA']) direction.x -= moveSpeed;
    if (keys['KeyD']) direction.x += moveSpeed;
    if (keys['KeyQ']) direction.y -= moveSpeed;
    if (keys['KeyE']) direction.y += moveSpeed;

    // Normalize to prevent faster diagonal movement
    if (direction.length() > 0) direction.normalize();

    // Move relative to camera
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const right = new THREE.Vector3();
    right.crossVectors(forward, camera.up).normalize();

    // Apply movement
    camera.position.add(forward.multiplyScalar(direction.z * moveSpeed));
    camera.position.add(right.multiplyScalar(direction.x * moveSpeed));
    camera.position.y += direction.y * moveSpeed; // vertical movement

    renderer.render(scene, camera);

    const moved = forceRedoLookingAt || !camera.position.equals(prevCameraPosition);
    const rotated = forceRedoLookingAt || !camera.rotation.equals(prevCameraRotation);

    prevCameraPosition.copy(camera.position);
    prevCameraRotation.copy(camera.rotation);

    if (!moved && !rotated) { return; }
    forceRedoLookingAt = false;

    // update text with camera position and angle.
    const positionInput = document.getElementById("CameraPositionInput");
    positionInput.value = "(" + camera.position.x.toFixed(2) + ", " + camera.position.y.toFixed(2) + ", " +  camera.position.z.toFixed(2) + ")";
    
    const angleInput = document.getElementById("CameraAngleInput");
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    let yaw = Math.atan2(dir.x, dir.z) * 180 / Math.PI;
    yaw *= -1;
    if (yaw < 0) yaw = 360 - (yaw*-1);
    angleInput.value = (yaw).toFixed(2);

    // there is definitely a better way to tell you what you looked at but I want to get this done already
    const raycaster = new THREE.Raycaster();
    const cameraDirection = new THREE.Vector3();
    camera.getWorldDirection(cameraDirection);
    raycaster.set(camera.position, cameraDirection);
    const intersects = raycaster.intersectObjects(AllObjectsToLookAt, true);
    const sortedIntersects = [...intersects].sort((a, b) => {
      const [a1, a2] = a.object.name.split("_").map(Number);
      const [b1, b2] = b.object.name.split("_").map(Number);
      return (a1 - b1) || (a2 - b2);
    });
    const frag = document.createDocumentFragment();
    const found = {}
    for (let i = 0; i < sortedIntersects.length; i++) {
      const name = sortedIntersects[i].object.name;
      const indexBoth = name.split("_");
      if (found[name]) continue;
      found[name] = true;
      
      if (i != 0) {
        frag.appendChild(document.createElement("br"));
      }
      frag.appendChild(document.createTextNode(`${AllSpawnData[indexBoth[0]].name}: ${parseInt(indexBoth[1])+1}`));
    }

    if (sortedIntersects.length == 0) {
      document.getElementById("LookingAtThreeJSText").innerText = "Looking at no spawns";
    } else {
      document.getElementById("LookingAtThreeJSText").replaceChildren(frag);
    }
  };
  animate();

  // resize callers
  window.addEventListener('resize', () => { resizeThreeJSHandler(); });
  const element = document.getElementById("ThreeJsDisplay");
  const resizeObserver = new ResizeObserver((entries) => {
    for (let _ of entries) { resizeThreeJSHandler(); }
  });
  resizeObserver.observe(element);
}

// ------------------ Make Shapes ----------------------

function makeCylinder(name, meshColor, x, y, z, scale) {
  // Create the cylinder
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 16);
  const material = new THREE.MeshStandardMaterial({ color: meshColor });
  const cylinder = new THREE.Mesh(geometry, material);
  cylinder.position.set(x, y, z);
  cylinder.scale.set(1 * scale[0], 1 * scale[1], 1 * scale[2]);
  cylinder.name = name;

  // Add an always-visible outline
  const edges = new THREE.EdgesGeometry(geometry);
  const lineMaterial = new THREE.LineBasicMaterial({ 
      color: meshColor,
      linewidth: 1,
      depthTest: false,
      transparent: true
  });
  const outline = new THREE.LineSegments(edges, lineMaterial);
  outline.position.copy(cylinder.position);
  outline.scale.copy(cylinder.scale);
  outline.renderOrder = 999;

  scene.add(cylinder);
  scene.add(outline);
  return [ cylinder, outline ];
}

function makeArrow(name, meshColor, x, y, z, angle, scale) {
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0);
  arrowShape.lineTo(2, 0);
  arrowShape.lineTo(2, -1);
  arrowShape.lineTo(4, 1);
  arrowShape.lineTo(2, 3);
  arrowShape.lineTo(2, 2);
  arrowShape.lineTo(0, 2);
  arrowShape.lineTo(0, 0);
  const extrudeSettings = {
    depth: 1,
    bevelEnabled: false
  };

  const geometry = new THREE.ExtrudeGeometry(arrowShape, extrudeSettings);
  geometry.center();

  const material = new THREE.MeshBasicMaterial({ color: meshColor });

  const arrowMesh = new THREE.Mesh(geometry, material);
  arrowMesh.name = name;
  arrowMesh.scale.set(0.5 * scale[0], 0.5 * scale[1], 0.5 * scale[2]);
  arrowMesh.rotation.x = Math.PI / 2;
  arrowMesh.position.set(x, y, z);
  arrowMesh.rotation.z = (angle + 90) * Math.PI / 180;

  const edges = new THREE.EdgesGeometry(geometry);
  const outlineMaterial = new THREE.LineBasicMaterial({
    color: meshColor,
    linewidth: 1,
    depthTest: false,
    transparent: true
  });

  const outline = new THREE.LineSegments(edges, outlineMaterial);
  outline.position.copy(arrowMesh.position);
  outline.rotation.copy(arrowMesh.rotation);
  outline.scale.copy(arrowMesh.scale);
  outline.renderOrder = 999;

  // Flatten_RawObjects.push(arrowMesh);
  scene.add(arrowMesh);
  scene.add(outline);
  return [ arrowMesh, outline ];
}

function makeAllShapesFromScratch() {
  for (let i = 0; i < AllSpawnedObjects.length; i++) {
    disposeMesh(AllSpawnedObjects[i]);
  }
  AllSpawnedObjects = [];
  AllObjectsToLookAt = [];

  for (let i = 0; i < AllSpawnData.length; i++) {
    if (!SpawnVisuals[i].render) continue; // Don't make shape for spawn limits

    for (let j = 0; j < AllSpawnData[i].spawns.length; j++) {
      const data = SpawnVisuals[i];
      if (!data) continue;
      const { _render, color, scale } = data;

      switch (i) {
        case 0:
        case 1:
        case 2:
        case 4: {
          const objects = makeArrow(`${i}_${j}`, color, AllSpawnData[i].spawns[j].x_pos, AllSpawnData[i].spawns[j].y_pos, AllSpawnData[i].spawns[j].z_pos, AllSpawnData[i].spawns[j].angle, scale);
          AllSpawnedObjects.push(objects[0]);
          AllSpawnedObjects.push(objects[1]);
          AllObjectsToLookAt.push(objects[0]);
          break;
        } default: {
          const objects = makeCylinder(`${i}_${j}`, color, AllSpawnData[i].spawns[j].x_pos, AllSpawnData[i].spawns[j].y_pos, AllSpawnData[i].spawns[j].z_pos, scale);
          AllSpawnedObjects.push(objects[0]);
          AllSpawnedObjects.push(objects[1]);
          AllObjectsToLookAt.push(objects[0]);
          break;
        }
      }
    }
  }
}

/* ------------------------ legend/icons on top left ------------------------- */

function showAllKeysIn3DViewer() {
  const frag = document.createDocumentFragment();

  for (let i = 0; i < AllSpawnData.length; i++) {
    const spawn = AllSpawnData[i];
    const key = `3DKey_${i.toString(10).padStart(2, "0")}`;
    const isArrowIcon = spawn.type.includes("Player") || spawn.type.includes("Vehicle");
    if (spawn.type == "Spawn Limit") continue;

    const divParent = document.createElement("div");
    divParent.classList.add("ThreeJSKey");

    divParent.appendChild(DOM_addAny("input", {
      "type": "checkbox",
      "id": key,
      "name": key,
      "onchange": (e) => { toggleRenderIndex(i, e.target.checked); },
      "checked": SpawnVisuals[i].render
    }));

    const iconColor = `#${SpawnVisuals[i].color.toString(16).padStart(6, '0')}`;
    const iconContainer = DOM_addAny("span", { "className": "ThreeJSIconOutline" });
    const icon = document.createElement("label");
    icon.htmlFor = key;
    icon.classList.add(isArrowIcon ? "arrow" : "circle" );
    icon.style.background = iconColor;
    iconContainer.appendChild(icon);
    divParent.appendChild(iconContainer);

    const leftSideIcon = document.getElementById(`3DKey_LeftSide_Icon_${i.toString(10).padStart(2, "0")}`);
    if (leftSideIcon)
      leftSideIcon.style.background = iconColor;


    divParent.appendChild(DOM_addAny("label", {
      "htmlFor": key,
      "innerText": spawn.name
    }));

    const colorChangeHandler = function(e) {
      SpawnVisuals[i].color = parseInt(e.target.value.replaceAll("#",""), 16)
      icon.style.background = e.target.value;
      document.getElementById(`3DKey_LeftSide_Icon_${i.toString(10).padStart(2, "0")}`).style.background = e.target.value;
      makeAllShapesFromScratch();
    }
    divParent.appendChild(DOM_addAny("input", {
      "type": "color",
      "id": `${key}_color`,
      "value": `#${SpawnVisuals[i].color.toString(16).padStart(6, '0')}`,
      "onchange": (e) => { colorChangeHandler(e); }
    }));

    frag.appendChild(divParent);
  }

  document.getElementById("ThreeJSKeysGrid").replaceChildren(frag);
}

/* ------------------------------- Loading user files (thanks chatGPT) ------------------------- */

async function mapDraggedIn(ev) {
  ev.preventDefault();
  ChangeMapLoadedFile(ev.dataTransfer.items[0].getAsFile());
}

async function ChangeMapLoadedFile(file) {
  if (!file || isLoadingMap) return;
  document.getElementById("LoadingMapText").innerText = "Loading...";
  isLoadingMap = true;

  const { General3JS_Importer } = await import('../Resources/threejs_importer_exporter.js');
  const result = await General3JS_Importer(file);

  if (result.type == "error") {
    document.getElementById("LoadingMapText").innerText = result.message;
  }
  if (result.type == "model") {
    if (currentMap) scene.remove(currentMap);
    currentMap = result.message;
    scene.add(currentMap);
    document.getElementById("LoadingMapText").innerText = "";
  }
  isLoadingMap = false;
}

/* -------------------- Other ------------------- */

function LookAtHandler(index_SpawnType, index_SpawnNumber) {
  // move camera to ~100 unites of spawn if too far
  let newPos = AllSpawnData[index_SpawnType].spawns[index_SpawnNumber];
  const target = new THREE.Vector3(newPos.x_pos, newPos.y_pos, newPos.z_pos);
  const distance = camera.position.distanceTo(target);
  if (distance > 100) {
    const dir = camera.position.clone().sub(target).normalize();
    camera.position.copy(target).addScaledVector(dir, 100);
  }

  // rotate camera
  camera.lookAt(new THREE.Vector3(newPos.x_pos, newPos.y_pos, newPos.z_pos));
}

function resetCamera() {
  camera.position.set(0, 75, 100);
  camera.lookAt(new THREE.Vector3(0, 0, 0));
}

function disposeMesh(mesh) {
  if (mesh.geometry) {
    mesh.geometry.dispose();
  }
  if (mesh.material) {
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach(m => m.dispose());
    } else {
      mesh.material.dispose();
    }
  }
  scene.remove(mesh);
  mesh.geometry = null;
  mesh.material = null;
}

function CameraPositionChange(str) {
  const values = str.match(/-?\d+(\.\d+)?/g).map(Number);
  const curPos = camera.position;
  const newX = values.length > 0 ? values[0] : curPos.x;
  const newY = values.length > 1 ? values[1] : curPos.y;
  const newZ = values.length > 2 ? values[2] : curPos.z;
  camera.position.set(newX, newY, newZ);
}

function CameraAngleChange(str) {
  const match = str.match(/-?\d+(\.\d+)?/);
  const yaw = match ? Number(match[0]) : 0;

  camera.rotation.set(
    camera.rotation.x,
    THREE.MathUtils.degToRad(180 - yaw),
    camera.rotation.z,
    "YXZ"
  );
}

function quickAdd(index, position = undefined) {
  let x = parseFloat(position ? position.x : camera.position.x);
  let y = parseFloat(position ? position.y : camera.position.y);
  let z = parseFloat(position ? position.z : camera.position.z);
    
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  let angle = Math.atan2(dir.x, dir.z) * 180 / Math.PI;
  angle *= -1;
  if (angle < 0)
    angle = 360 - (angle*-1);
  angle = parseInt(angle.toFixed(2));

  // add new spawn, change only whats needed and display it in grid
  addNewSpawn_defaults(index);
  const newSpawnIndex = AllSpawnData[index].spawns.length-1;
  AllSpawnData[index].spawns[newSpawnIndex].x_pos = x;
  AllSpawnData[index].spawns[newSpawnIndex].y_pos = y;
  AllSpawnData[index].spawns[newSpawnIndex].z_pos = z;
  if (AllSpawnData[index].spawns[newSpawnIndex].angle != undefined) {
    AllSpawnData[index].spawns[newSpawnIndex].angle = angle;
  }
  refreshSpawnData(index);
}

function quickAdd_LookingAt(index) {
  camera.updateMatrixWorld(true);

  // Straight ray from the camera, along its forward direction
  const origin = new THREE.Vector3();
  const direction = new THREE.Vector3();
  camera.getWorldPosition(origin);
  camera.getWorldDirection(direction);
  const raycaster = new THREE.Raycaster(origin, direction);

  // Check if looking at map
  if (currentMap) {
    const hits = raycaster.intersectObject(currentMap, true);
    if (hits.length > 0) {
      quickAdd(index, hits[0].point.clone());
      return;
    }
  }

  // check if looking at y=0 plane (where objects spawn if no collision, and matches grid on ground)
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const planeHit = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(groundPlane, planeHit)) {
    quickAdd(index, planeHit);
    return;
  }

  alert("You aren't looking at anything where a spawn can be added. Move the camera and point it elsewhere (preferably downward).")
}

/* -------------------- Export Scene ------------ */

async function exportScene(ext = ".glb") {
  const { General3JS_Exporter } = await import('../Resources/threejs_importer_exporter.js');
  await General3JS_Exporter(scene, fileNumToStr()+ext);
}

/* -------------------- Run When file is loaded ------------------- */

makeThreeJSWindow();