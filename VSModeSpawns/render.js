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

var arrowsIndex = [-1, -1];
var AllSpawnedObjects = []; // contains all objects in the scene to delete/remove
var AllArrowObjects = []; // contains arrows when clicking on an element
var AllObjectsToLookAt = []; // contains objects you can look at and click at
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
  { render: true, color: 0x0000FF, scale: [5, 4, 5] }, // Vehicle Power up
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
function toggleRenderIndex(index, checked, isShiftPressed = false) {
  SpawnVisuals[index].render = checked;
  if (isShiftPressed) {
    SpawnVisuals.forEach((visual) => {
      if (visual.color)
        visual.render = checked;
    });
  }

  // Update 3D view shapes (remove dragging arrows if on a hidden element now)
  if (arrowsIndex[0] != -1 && SpawnVisuals[arrowsIndex[0]].render == false) {
    arrowsIndex[0] = -1;
    arrowsIndex[1] = -1;
  }
  makeAllShapesFromScratch();

  // update all on screen info for whats shown in 3D view and not in 3D view
  for (let i = 0; i < AllSpawnData.length; i++) {
    if (!SpawnVisuals[i].color) continue;

    const strHelp = i.toString(10).padStart(2, "0");
    const show = SpawnVisuals[i].render;
    document.getElementById(`3DKey_LeftSide_Open_${strHelp}`).style.display = show ? "" : "none";
    document.getElementById(`3DKey_LeftSide_Crossed_${strHelp}`).style.display = !show ? "" : "none";
    document.getElementById(`3DKey_${strHelp}`).checked = show;
  }
}

var currentMap = null;
var scene = null;
var camera = null;
var controls = null;
var gridHelper = null;
var isLoadingMap = false;
var forceRedoLookingAt = true;

function makeThreeJSWindow() {
  const container = document.getElementById('ThreeJsDisplay');
  const keys = {};

  // function setup
  const resizeThreeJSHandler = function(renderer) {
    const container = document.getElementById('ThreeJsDisplay');
    const width = container.getBoundingClientRect().width;
    const height = container.getBoundingClientRect().height;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, true);
  }
  const setup_camera = function() {
    camera = new THREE.PerspectiveCamera(75, container.getBoundingClientRect().width / container.getBoundingClientRect().height, 0.1, 100000);
    resetCamera();
  }
  const setup_renderer = function() {
    const renderer = new THREE.WebGLRenderer();
    renderer.setSize(container.getBoundingClientRect().width, container.getBoundingClientRect().height, false);
    container.prepend(renderer.domElement);
    return renderer;
  }
  const setup_rightClickLock = function(controls) {
    // change how right click works
    renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
    renderer.domElement.addEventListener('mousedown', (e) => {
      if (e.button === 2)
        controls.lock();
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 2 && controls.isLocked)
        controls.unlock();
    });

    // Prevent large jumps in camera
    let ignoreNextMove = false;
    controls.addEventListener('lock', () => { ignoreNextMove = true; });
    document.addEventListener('mousemove', (e) => {
      if (!controls.isLocked) return;

      const spike = (Math.pow(e.movementX, 2) + Math.pow(e.movementY, 2)) > Math.pow(150, 2);
      if (ignoreNextMove || spike) {
        ignoreNextMove = false;
        e.stopImmediatePropagation();
      }
    }, true);
  }
  const setup_leftClickSpawns = function(renderer) {
    renderer.domElement.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return; // left click only

      const pointer = new THREE.Vector2();
      if (controls.isLocked) {
        pointer.set(0, 0);
      } else {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      }

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(AllObjectsToLookAt, true);
      if (hits.length == 0) {
        const hits = raycaster.intersectObjects(AllArrowObjects, true);
        if (hits.length == 0) {
          arrowsIndex[0] = -1;
          arrowsIndex[1] = -1;
          clearArrows();
          updateBottomRight3DView();
        }
        return;
      }

      const hit = hits[0];
      const name = hit.object.name;
      const indexBoth = name.split("_").map(Number);
      arrowsIndex[0] = indexBoth[0];
      arrowsIndex[1] = indexBoth[1];
      makeAxisArrowAppear();
      updateBottomRight3DView();
    });
  }
  const setup_mouseMoveArrow = function(renderer) {
    let isDragging = false;
    let direction = "w";
    let initialDistanceOfClick = -1;
    let previousDistanceOfClick = -1;

    const determinePositionOfClick = function(e) {
      const pointer = new THREE.Vector2();
      if (controls.isLocked) {
        pointer.set(0, 0);
      } else {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      }

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(pointer, camera);

      const spawnData = AllSpawnData[arrowsIndex[0]].spawns[arrowsIndex[1]];
      const position = new THREE.Vector3(spawnData.x_pos, spawnData.y_pos, spawnData.z_pos);

      // axis vector for the clicked arrow
      const axisDir = new THREE.Vector3(
        direction === "x" ? 1 : 0,
        direction === "y" ? 1 : 0,
        direction === "z" ? 1 : 0
      );
      const camDir = camera.getWorldDirection(new THREE.Vector3());
      const normal = camDir.clone()
        .sub(axisDir.clone().multiplyScalar(camDir.dot(axisDir)))
        .normalize();
      const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, position);

      // point of intersection of the mouse ray with the plane
      const intersectPoint = new THREE.Vector3();
      raycaster.ray.intersectPlane(dragPlane, intersectPoint);

      return intersectPoint.clone().sub(position).dot(axisDir);
    }

    renderer.domElement.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return; // left click only
      if (AllArrowObjects.length == 0) return; // no arrow to drag

      const pointer = new THREE.Vector2();
      if (controls.isLocked) {
        pointer.set(0, 0);
      } else {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      }

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(AllArrowObjects, true);
      if (hits.length == 0) return;

      const hit = hits[0];
      const name = hit.object.name;
      direction = name.split("_")[2]; // x, y, z
      isDragging = true;
      initialDistanceOfClick = determinePositionOfClick(e);
      previousDistanceOfClick = determinePositionOfClick(e);

      e.stopImmediatePropagation();
    }, true);

    document.addEventListener('mouseup', (e) => {
      if (isDragging && arrowsIndex[0] != -1) {
        const deltaPosition = determinePositionOfClick(e) - initialDistanceOfClick;
        const spawnData = AllSpawnData[arrowsIndex[0]].spawns[arrowsIndex[1]];
        const position = {
          "x": spawnData.x_pos + (direction == "x" ? deltaPosition : 0),
          "y": spawnData.y_pos + (direction == "y" ? deltaPosition : 0),
          "z": spawnData.z_pos + (direction == "z" ? deltaPosition : 0)
        };
        spawnData.x_pos = position.x;
        spawnData.y_pos = position.y;
        spawnData.z_pos = position.z;

        refreshSpawnData(arrowsIndex[0]);
      }
      isDragging = false;
    });

    document.addEventListener('mousemove', (e) => {
      if (isDragging && arrowsIndex[0] != -1) {
        // try catch here to prevent infinite error loops that would 
        try {
          camera.updateMatrixWorld();
          const deltaPosition = determinePositionOfClick(e) - previousDistanceOfClick;

          const nameStart = `${arrowsIndex[0]}_${arrowsIndex[1]}`;
          const names = [ '', '_x', '_y', '_z' ];
          for (const cur of names) {
            const obj = scene.getObjectByName(`${nameStart}${cur}`);
            obj.position.copy(new THREE.Vector3(
              obj.position.x + (direction == "x" ? deltaPosition : 0),
              obj.position.y + (direction == "y" ? deltaPosition : 0),
              obj.position.z + (direction == "z" ? deltaPosition : 0)
            ));
          }
          previousDistanceOfClick = determinePositionOfClick(e);
          forceRedoLookingAt = true;
        } catch (e) {
          console.error(`Mouse Move Error: ${e}`);
        }
      }
    });
  }
  const setup_focusingRenderer = function(renderer) {
    let isFocused = false;
    renderer.domElement.tabIndex = 0;
    renderer.domElement.style.outline = 'none';
    renderer.domElement.addEventListener('focus', () => { isFocused = true; });
    renderer.domElement.addEventListener('blur', () => { isFocused = false; })
    document.addEventListener('keydown', (event) => {
      if (isFocused) {
        event.preventDefault();
        keys[event.code] = true;
      }
    });
    document.addEventListener('keyup', (event) => { keys[event.code] = undefined; });
    window.addEventListener('blur', () => {
      isFocused = false;
      for (const k in keys)
        keys[k] = undefined;
    });
  }
  const setup_light = function() {
    const light = new THREE.PointLight( 0xffffffff, 3, 0, 0.1 );
    scene.add( light );
    return light;
  }
  const setup_baseGrid = function() {
    // Have basic map of just a grid
    const size = 600;
    const divisions = 600;
    gridHelper = new THREE.GridHelper(size, divisions, 0xffffff, 0x555555);
    gridHelper.renderOrder = 0;
    gridHelper.material.depthTest = false;
    scene.add(gridHelper);
  }
  const setup_resize = function(renderer) {
    window.addEventListener('resize', () => { resizeThreeJSHandler(renderer); });
    const element = document.getElementById("ThreeJsDisplay");
    const resizeObserver = new ResizeObserver((entries) => {
      for (let _ of entries) { resizeThreeJSHandler(renderer); }
    });
    resizeObserver.observe(element);
  }

  // ------------------ mainline ------------------
  scene = new THREE.Scene();
  setup_camera();
  const renderer = setup_renderer();
  controls = new PointerLockControls(camera, renderer.domElement);
  setup_rightClickLock(controls);
  setup_leftClickSpawns(renderer);
  setup_mouseMoveArrow(renderer);
  setup_focusingRenderer(renderer);
  const light = setup_light();
  setup_baseGrid();
  setup_resize(renderer);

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
    if (keys['KeyC']) moveSpeed = 0.25;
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
}

// --------------- Show spawn info on bottom right of 3D view ------------------

function deleteSelectedSpawn() {
  if (arrowsIndex[0] == -1 || arrowsIndex[1] == -1)
    return;

  AllSpawnData[arrowsIndex[0]].spawns.splice(arrowsIndex[1], 1);
  refreshSpawnData(arrowsIndex[0]);

  arrowsIndex[0] = -1;
  arrowsIndex[1] = -1;
  makeAxisArrowAppear();
  updateBottomRight3DView();
  forceRedoLookingAt = true;
}

function updateBottomRight3DView() {
  const parentContainer = document.getElementById("ThreeJSCurrentSpawnInfo");
  if (arrowsIndex[0] == -1 || arrowsIndex[1] == -1) {
    parentContainer.style.display = "none";
    return;
  }

  const parentContainer_Limit = document.getElementById("ThreeJSCurrentSpawnInfo_Limit");
  parentContainer_Limit.style.display = "none";
  if (arrowsIndex[0] > 1 && AllSpawnData[arrowsIndex[0]-1].name.includes("Limit")) {
    parentContainer_Limit.style.display = "";

    const LimitData = AllSpawnData[arrowsIndex[0]-1].spawns;
    const frag = document.createDocumentFragment();
    frag.appendChild(DOM_addAny("p", { "innerText": "# Players" }));
    frag.appendChild(DOM_addAny("p", { "innerText": "Max Spawns" }));
    for (let i = 0; i < LimitData.length; i++) {
      let className = "";
      if (i == 0) className = "AdvancedOnly";

      frag.appendChild(DOM_addAny("p", { "innerText": `${i+1}`, className }));

      const divForAmt = document.createElement("div");
      divForAmt.appendChild(makeFixedNumInput(LimitData[i].val, 0, 255, 1, arrowsIndex[0]-1, i, "val"));
      divForAmt.className = className;
      frag.appendChild(divForAmt);
    }
    document.getElementById("ThreeJSCurrentSpawnInfo_Limit_Grid").replaceChildren(frag);
  }

  const spawnData = AllSpawnData[arrowsIndex[0]];
  parentContainer.style.display = "";
  document.getElementById("ThreeJSCurrentSpawnInfo_Name").innerText = `${spawnData.name}: ${parseInt(arrowsIndex[1])+1}`;

  const grid = document.getElementById("ThreeJSCurrentSpawnInfo_Grid");
  const frag = document.createDocumentFragment();


  frag.appendChild(DOM_addAny("p", { "innerText": "X Position" }));
  frag.appendChild(makePositionElements(spawnData.spawns[arrowsIndex[1]].x_pos, arrowsIndex[0], arrowsIndex[1], "x_pos"));
  frag.appendChild(DOM_addAny("p", { "innerText": "Y Position" }));
  frag.appendChild(makePositionElements(spawnData.spawns[arrowsIndex[1]].y_pos, arrowsIndex[0], arrowsIndex[1], "y_pos"));
  frag.appendChild(DOM_addAny("p", { "innerText": "Z Position" }));
  frag.appendChild(makePositionElements(spawnData.spawns[arrowsIndex[1]].z_pos, arrowsIndex[0], arrowsIndex[1], "z_pos"));

  switch (spawnData.type) {
    case "Player Spawn": {
      frag.appendChild(DOM_addAny("p", { "innerText": "Unused Two Bytes", "className": "AdvancedOnly" }));
      const divForUnused2Bytes = document.createElement("div");
      divForUnused2Bytes.className = "AdvancedOnly";
      divForUnused2Bytes.appendChild(makeFixedNumInput(spawnData.spawns[arrowsIndex[1]].unused_2_bytes, -32768, 65535, 1, arrowsIndex[0], arrowsIndex[1], "unused_2_bytes"));
      frag.appendChild(divForUnused2Bytes);

      frag.appendChild(DOM_addAny("p", { "innerText": "Angle" }));
      const divForAngle = document.createElement("div");
      divForAngle.appendChild(makeFixedNumInput(spawnData.spawns[arrowsIndex[1]].angle, 0, 65535, 1, arrowsIndex[0], arrowsIndex[1], "angle"));
      frag.appendChild(divForAngle);
      break;
    } case "Vehicle Spawn": {
      frag.appendChild(DOM_addAny("p", { "innerText": "Angle" }));
      const divForAngle = document.createElement("div");
      divForAngle.appendChild(makeFixedNumInput(spawnData.spawns[arrowsIndex[1]].angle, 0, 65535, 1, arrowsIndex[0], arrowsIndex[1], "angle"));
      frag.appendChild(divForAngle);

      frag.appendChild(DOM_addAny("p", { "innerText": "Vehicle(s)" }));
      const divForID = document.createElement("div");
      divForID.appendChild(makeSelectVehicleIDs(arrowsIndex[0], arrowsIndex[1]));
      divForID.appendChild(makePTagOfText("Raw Value:", true));
      const valueInput = makeFixedNumInput(spawnData.spawns[arrowsIndex[1]].id, -32768, 65535, 1, arrowsIndex[0], arrowsIndex[1], "id");
      valueInput.className = "AdvancedOnly";
      valueInput.value = spawnData.spawns[arrowsIndex[1]].id;
      divForID.appendChild(valueInput);
      frag.appendChild(divForID);
      break;
    } case "Weapon Spawn": {
      frag.appendChild(DOM_addAny("p", { "innerText": "Item" }));
      const divForID = document.createElement("div");
      const valueInput = makeFixedNumInput(spawnData.spawns[arrowsIndex[1]].id, -2147483648, 4294967295, 1, arrowsIndex[0], arrowsIndex[1], "id");
      valueInput.className = "AdvancedOnly";
      valueInput.value = spawnData.spawns[arrowsIndex[1]].id;
      divForID.appendChild(makeSelectWeaponIDs(arrowsIndex[0], arrowsIndex[1]));
      divForID.appendChild(makePTagOfText("Raw Value:", true));
      divForID.appendChild(valueInput);
      frag.appendChild(divForID);
      break;
    } case "Crown Spawn": {
      frag.appendChild(DOM_addAny("p", { "innerText": "Unused 4 bytes", "className": "AdvancedOnly" }));
      const divForUnused4Bytes = document.createElement("div");
      divForUnused4Bytes.className = "AdvancedOnly";
      divForUnused4Bytes.appendChild(makeFixedNumInput(spawnData.spawns[arrowsIndex[1]].unused_4_bytes, -2147483648, 4294967295, 1, arrowsIndex[0], arrowsIndex[1], "unused_4_bytes"));
      frag.appendChild(divForUnused4Bytes);
      break;
    } case "Custom 16 bytes": {
      frag.appendChild(DOM_addAny("p", { "innerText": "Byte 13" }));
      const byte13Div = document.createElement("div");
      byte13Div.appendChild(makeFixedNumInput(spawnData.spawns[arrowsIndex[1]].byte_13, -128, 255, 1, arrowsIndex[0], arrowsIndex[1], "byte_13"));
      frag.appendChild(byte13Div);

      frag.appendChild(DOM_addAny("p", { "innerText": "Byte 14" }));
      const byte14Div = document.createElement("div");
      byte14Div.appendChild(makeFixedNumInput(spawnData.spawns[arrowsIndex[1]].byte_14, -128, 255, 1, arrowsIndex[0], arrowsIndex[1], "byte_14"));
      frag.appendChild(byte14Div);

      frag.appendChild(DOM_addAny("p", { "innerText": "Byte 15" }));
      const byte15Div = document.createElement("div");
      byte15Div.appendChild(makeFixedNumInput(spawnData.spawns[arrowsIndex[1]].byte_15, -128, 255, 1, arrowsIndex[0], arrowsIndex[1], "byte_15"));
      frag.appendChild(byte15Div);

      frag.appendChild(DOM_addAny("p", { "innerText": "Byte 16" }));
      const byte16Div = document.createElement("div");
      byte16Div.appendChild(makeFixedNumInput(spawnData.spawns[arrowsIndex[1]].byte_16, -128, 255, 1, arrowsIndex[0], arrowsIndex[1], "byte_16"));
      frag.appendChild(byte16Div);
      break;
    } default: {
      console.error("Unknown spawn type:", spawnType);
    }
  }

  grid.replaceChildren(frag);
}

// ---------------- Make Arrows when clicking an object ----------------

function clearArrows() {
  for (let i = 0; i < AllArrowObjects.length; i++) {
    disposeMesh(AllArrowObjects[i]);
  }
  AllArrowObjects = [];
}

function createAxisArrow(color, name) {
  const shaftLen = 10.0, shaftR = 0.4;
  const headLen = 3.0, headR = 1.2;
  const t = 0.2; // outline thickness

  const group = new THREE.Group();
  const fill = new THREE.MeshBasicMaterial({ color });
  const outline = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });

  const add = (geo, y, mat) => {
    geo.translate(0, y, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name; // so clicking any part still gives you the arrow's name
    group.add(mesh);
  };

  // Colored parts
  add(new THREE.CylinderGeometry(shaftR, shaftR, shaftLen, 16), shaftLen / 2, fill);
  add(new THREE.ConeGeometry(headR, headLen, 16), shaftLen + headLen / 2, fill);

  // Black outline parts (slightly bigger, back faces only)
  add(new THREE.CylinderGeometry(shaftR + t, shaftR + t, shaftLen + t, 16), (shaftLen - t) / 2, outline);
  add(new THREE.ConeGeometry(headR + t, headLen + 2 * t, 16), shaftLen + headLen / 2, outline);

  return group;
};

function makeAxisArrowAppear() {
  const AXES = [
    { key: 'x', color: 0xff0000, dir: new THREE.Vector3(1, 0, 0) }, // red
    { key: 'y', color: 0x00ff00, dir: new THREE.Vector3(0, 1, 0) }, // green
    { key: 'z', color: 0x0000ff, dir: new THREE.Vector3(0, 0, 1) }, // blue
  ];
  clearArrows();

  if (arrowsIndex[0] == -1) return;
  if (arrowsIndex[0] >= AllSpawnData.length || arrowsIndex[1] >= AllSpawnData[arrowsIndex[0]].spawns.length) {
    arrowsIndex[0] = -1;
    arrowsIndex[1] = -1;
    return;
  }

  const up = new THREE.Vector3(0, 1, 0);
  const spawnData = AllSpawnData[arrowsIndex[0]].spawns[arrowsIndex[1]];
  const position = new THREE.Vector3(spawnData.x_pos, spawnData.y_pos, spawnData.z_pos);
  const name = `${arrowsIndex[0]}_${arrowsIndex[1]}`;
  for (const axis of AXES) {
    const arrow = createAxisArrow(axis.color, `${name}_${axis.key}`);
    arrow.name = `${name}_${axis.key}`;
    arrow.position.copy(position);
    arrow.quaternion.setFromUnitVectors(up, axis.dir); // rotate +Y onto the axis
    scene.add(arrow);
    AllSpawnedObjects.push(arrow);
    AllArrowObjects.push(arrow);
  }
};

// ------------------ Make Shapes ----------------------

function makeCylinder(name, meshColor, x, y, z, scale, spawnIndex) {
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
    depthTest: !document.getElementById("ShowSpawnsThroughWallsCheckbox").checked,
    transparent: true
  });
  const outline = new THREE.LineSegments(edges, lineMaterial);
  outline.position.copy(cylinder.position);
  outline.scale.copy(cylinder.scale);
  outline.renderOrder = 999;

  // show dotted axis to floor if this spawn spawns on the floor (crown and pilot pickups)
  if (([6, 8, 11]).includes(spawnIndex)) {
    // place on position "y" and not halfway inside
    const box = new THREE.Box3().setFromObject(cylinder);
    cylinder.position.y += y - box.min.y;
    outline.position.copy(cylinder.position);

    // make dotted lines
    const raycastPosition = new THREE.Vector3(x, y + 0.40, z); // 0.40 is a guess on how leeway a spawn can be in the ground
    const direction = new THREE.Vector3(0, -1, 0);
    const raycaster = new THREE.Raycaster(raycastPosition, direction);
    let hits = [];
    if (currentMap)
      hits = raycaster.intersectObject(currentMap, true);

    const dotted_points = [
      new THREE.Vector3(x, y ,z),
      (hits.length == 0) ? new THREE.Vector3(x, 0, z) : hits[0].point.clone()
    ];
    const dotted_geometry = new THREE.BufferGeometry().setFromPoints(dotted_points);

    const dotted_material = new THREE.LineDashedMaterial({
      color: meshColor,
      scale: 2,
      dashSize: 4,
      gapSize: 4,
    });

    const dotted_line = new THREE.Line(dotted_geometry, dotted_material);
    dotted_line.computeLineDistances();

    // make outline of where it'll actually be
    const circle_outline_geometry = new THREE.CircleGeometry( 0.75, 32 );
    const circle_outline_material = new THREE.MeshBasicMaterial( { color: meshColor } );
    const circle_outline = new THREE.Mesh( circle_outline_geometry, circle_outline_material );
    circle_outline.position.copy((hits.length == 0) ? new THREE.Vector3(x, 0, z) : hits[0].point.clone());
    circle_outline.position.y += 0.02; // prevent flashing when inside of other object
    circle_outline.rotation.x = -Math.PI / 2; // face upward

    scene.add(cylinder);
    scene.add(outline);
    scene.add(dotted_line);
    scene.add(circle_outline);
    return [ cylinder, outline, dotted_line, circle_outline ];
  }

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

  // place on position "y" and not halfway inside
  const box = new THREE.Box3().setFromObject(arrowMesh);
  arrowMesh.position.y += y - box.min.y;

  const edges = new THREE.EdgesGeometry(geometry);
  const outlineMaterial = new THREE.LineBasicMaterial({
    color: meshColor,
    linewidth: 1,
    depthTest: !document.getElementById("ShowSpawnsThroughWallsCheckbox").checked,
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
    const data = SpawnVisuals[i];
    if (!data) continue;
    
    const { render, color, scale } = data;
    if (!render) continue; // Don't make shape for spawn limits

    for (let j = 0; j < AllSpawnData[i].spawns.length; j++) {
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
          const objects = makeCylinder(`${i}_${j}`, color, AllSpawnData[i].spawns[j].x_pos, AllSpawnData[i].spawns[j].y_pos, AllSpawnData[i].spawns[j].z_pos, scale, i);
          AllSpawnedObjects.push(objects[0]);
          AllSpawnedObjects.push(objects[1]);
          AllObjectsToLookAt.push(objects[0]);
          if (objects.length >= 3) // dotted line
            AllSpawnedObjects.push(objects[2]);
          if (objects.length >= 4) // circle of actual spawn location
            AllSpawnedObjects.push(objects[3]);
          break;
        }
      }
    }
  }

  makeAxisArrowAppear();
  updateBottomRight3DView();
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
      "onclick": (e) => { toggleRenderIndex(i, e.target.checked, e.shiftKey); },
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

    divParent.appendChild(DOM_addAny("button", {
      "innerHTML": LocationAdd,
      "title": "Quick Add (Camera Position)",
      "onclick": (e) => { quickAdd(i); }
    }));
    divParent.appendChild(DOM_addAny("button", {
      "innerHTML": CameraAdd,
      "title": "Quick Add (Looking At)",
      "onclick": (e) => { quickAdd_LookingAt(i); }
    }));

    divParent.appendChild(DOM_addAny("label", {
      "htmlFor": key,
      "innerText": spawn.name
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
  makeAllShapesFromScratch();
}

/* -------------------- Other ------------------- */

function ThreeJSCameraSens(value) {
  value = parseFloat(value);
  controls.pointerSpeed = value;
  document.getElementById("CameraSensitivity").value = value.toFixed(2);
}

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

function disposeMesh(obj) {
  obj.removeFromParent();

  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose();

    if (child.material) {
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of materials) {
        // dispose any textures the material holds
        for (const value of Object.values(mat)) {
          if (value && value.isTexture) value.dispose();
        }
        mat.dispose();
      }
    }
  });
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