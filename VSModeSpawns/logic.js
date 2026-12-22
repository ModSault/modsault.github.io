/* All contents for the file will be in this variable:
[
    {
        "name": "On-foot Spawns",
        "custom_spawn": false,
        "byte_length": 16 or 1 or CustomAmount,
        "type": "Player Spawn" or "Vehicle Spawn" or "Weapon Spawn" or "Crown Spawn" or "Spawn Limit" or "Custom"
        "spawns": [
            {
                "x_pos": 0.0,
                "y_pos": 0.0,
                "z_pos": 0.0,
                "unused_2_bytes": 0,
                "angle": 0
            },
            ... INFO FOR THIS ARRAY IS DEPENDENT ON TYPE
        ]
    },
    ...
]
This is meant to accommodate for custom types of spawns, but since the game isn't made to handle them it will be ignored.
*/
var AllSpawnData = []

// all of these are filled out when the tool makes the file for exporting
var fileDownloadContents = new ArrayBuffer(0); // contains raw bytes
var fileDownloadSegmentColor = new Uint8Array(0); // contains colors used in file preview area
var descriptions = {}; // contains information about what each offset does in game
var warnings = []; // contains warnings that are shown to the user above the export button
var errors = []; // contains errors that are shown to the user above the export button

var fileNum = 0;
var wasFileChanged = false;
var JSON_filenames = null; // contains info for filenames and what map they are for. Only used in relevant files grid at the top of the page.

/* ------------ Modify above variable ------------ */

function addNewSpawn_defaults(index) {
  let param1 = 0, param2 = 0, param3 = 0, param4 = 0, param5 = 0, param6 = 0, param7 = 0;
  let spawnType = AllSpawnData[index].type;
  switch (spawnType) {
    case "Player Spawn":
    case "Crown Spawn":
    case "Spawn Limit":
    case "Custom 16 bytes":
      break;
    case "Vehicle Spawn":
      param5 = 1; // 0 in invalid vehicle spawn ID. So switch it to 1
      break;
    case "Weapon Spawn":
      param4 = 0; // Homing Launcher for default On-foot Weapon
      if (index == 8) param4 = 11; // Booster Pack default for On-foot power up
      if (index == 10) param4 = 17; // Dual Blue Hyper Lasers default for Vehicle power up
      break;
    default:
      console.error("Unknown spawn type:", spawnType);
  }
  addNewSpawn(index, param1, param2, param3, param4, param5, param6, param7);
}
function addNewSpawn(index, param1 = 0, param2 = 0, param3 = 0, param4 = 0, param5 = 0, param6 = 0, param7 = 0) {
  let spawnType = AllSpawnData[index].type;
  switch (spawnType) {
    case "Player Spawn":
      AllSpawnData[index].spawns.push({
        x_pos: param1,
        y_pos: param2,
        z_pos: param3,
        unused_2_bytes: param4,
        angle: param5
      });
      break;
    case "Vehicle Spawn":
      AllSpawnData[index].spawns.push({
        x_pos: param1,
        y_pos: param2,
        z_pos: param3,
        angle: param4,
        id: param5
      });
      break;
    case "Weapon Spawn":
      AllSpawnData[index].spawns.push({
        x_pos: param1,
        y_pos: param2,
        z_pos: param3,
        id: param4
      });
      break;
    case "Crown Spawn":
      AllSpawnData[index].spawns.push({
        x_pos: param1,
        y_pos: param2,
        z_pos: param3,
        unused_4_bytes: param4
      });
      break;
    case "Spawn Limit":
      AllSpawnData[index].spawns.push({
        val: param1
      });
      break;
    case "Custom 16 bytes":
      AllSpawnData[index].spawns.push({
        x_pos: param1,
        y_pos: param2,
        z_pos: param3,
        byte_13: param4,
        byte_14: param5,
        byte_15: param6,
        byte_16: param7
      });
      break;
    default:
      console.error("Unknown spawn type:", spawnType);
  }

  // if 3D view, determine if looking at new spawn
  if(document.getElementById("ThreeJSRenderedCheckMark").checked)
    forceRedoLookingAt = true;
}

function initializeSpawnData(addSpawns = true) {
  AllSpawnData = [];
  let allNames = ["Player - Pilot Spawns", "Player - Arwing/Wolfen Spawns", "Player - Landmaster Spawns",
                  "Vehicle - Spawn Limit", "Vehicle - Spawns", "Pilot - Weapon Spawn Limit",
                  "Pilot - Weapon Spawns", "Pilot - PowerUp Spawn Limit", "Pilot - PowerUp Spawns",
                  "Vehicle - PowerUp Spawn Limit", "Vehicle - PowerUp Spawns", "Crown - Spawns"]
  let allTypes = ["Player Spawn", "Player Spawn", "Player Spawn",
                  "Spawn Limit", "Vehicle Spawn", "Spawn Limit",
                  "Weapon Spawn", "Spawn Limit", "Weapon Spawn",
                  "Spawn Limit", "Weapon Spawn", "Crown Spawn"]
  if (allNames.length != allTypes.length) {
    console.error("Spawn data names and types are not the same length!")
    return
  }

  for(let i = 0; i < allNames.length; i++) {
    let bytes = allTypes[i].toLowerCase().indexOf("limit") == -1 ? 16 : 1;
    AllSpawnData.push({
      name: allNames[i],
      custom_spawn: false,
      byte_length: bytes,
      type: allTypes[i],
      spawns: []
    });
    if (addSpawns) addNewSpawn_defaults(i);
    if (addSpawns && allTypes[i].toLowerCase().indexOf("limit") != -1) {
      addNewSpawn_defaults(i);
      addNewSpawn_defaults(i);
      addNewSpawn_defaults(i);
    }
  }
}

function addCustom16BytesToSpawnData(addSpawns = true) {
  let customNumber = AllSpawnData.length - 11;
  AllSpawnData.push({
    name: "User Custom - Spawn " + customNumber,
    custom_spawn: true,
    byte_length: 16,
    type: "Custom 16 bytes",
    spawns: []
  });
  if (addSpawns) addNewSpawn_defaults(AllSpawnData.length - 1);
}

function getHeaderNameOfSpawn(index) {
  const curData = AllSpawnData[index];
  return `${curData.name} (${curData.spawns.length})`;
}

/* ------------ Helper Functions to make certain html elements ------------ */

function makePTagOfText(text, advancedMode = false) {
  let pTag = document.createElement("p");
  pTag.innerText = text;
  if (advancedMode) {
    pTag.className = "AdvancedOnly";
  }
  return pTag;
}
function makePositionElements(value, index_SpawnType, index_SpawnNumber, nameOfElement) {
  let masterDiv = document.createElement("div");

  let floatInput = document.createElement("input");
  floatInput.type = "number";
  floatInput.value = parseFloat(value).toFixed(2);
  floatInput.step = "any";
  floatInput.name = "Position_As_Float";
  floatInput.onchange = function() {
    this.blur();
    AllSpawnData[index_SpawnType].spawns[index_SpawnNumber][nameOfElement] = parseFloat(floatInput.value);
    refreshSpawnData(index_SpawnType);
  }
  masterDiv.appendChild(floatInput);

  let pTag = makePTagOfText("Raw Hex:", true);
  masterDiv.appendChild(pTag);

  let hexInput = document.createElement("input");
  hexInput.type = "text";
  hexInput.value = floatToHex(value).toUpperCase();
  hexInput.name = "Position_As_Hex";
  hexInput.className = "AdvancedOnly";
  hexInput.onchange = function() {
    this.blur();
    let hexValue = hexInput.value;
    //remove all non-hex characters
    hexValue = hexValue.replace(/[^0-9A-Fa-f]/g, "");
    while (hexValue.length < 8) {
      hexValue = "0" + hexValue;
    }
    hexValue = hexValue.substring(0, 8);
    AllSpawnData[index_SpawnType].spawns[index_SpawnNumber][nameOfElement] = hexToFloat(hexValue);
    refreshSpawnData(index_SpawnType);
  }
  masterDiv.appendChild(hexInput);

  return masterDiv;
}
function makeFixedNumInput(value, min, max, step, index_SpawnType, index_SpawnNumber, nameOfElement) {
  let input = document.createElement("input");
  input.type = "number";
  input.value = value;
  input.min = min;
  input.max = max;
  input.step = step;
  input.name = "Fixed_Input"
  input.onchange = function() {
    this.blur();
    let newValue = parseInt(input.value);
    newValue = clampValue(newValue, min, max);
    AllSpawnData[index_SpawnType].spawns[index_SpawnNumber][nameOfElement] = newValue;
    refreshSpawnData(index_SpawnType);
  }
  return input;
}
function makeOtherBox(haveUpArrow, haveDownArrow, index_SpawnType, index_SpawnNumber, totalNumSpawns, hideArrows = false) {
  let divForOtherBox = document.createElement("div");
  divForOtherBox.classList.add("OtherBoxDiv");

  if (!hideArrows && haveUpArrow) {
    let upArrow = document.createElement("button");
    upArrow.innerHTML += arrowDownwardSVG;
    upArrow.classList.add("rotate180");
    upArrow.classList.add("AdvancedOnly");
    upArrow.onclick = function() {
      this.blur();
      let temp = AllSpawnData[index_SpawnType].spawns[index_SpawnNumber];
      AllSpawnData[index_SpawnType].spawns[index_SpawnNumber] = AllSpawnData[index_SpawnType].spawns[index_SpawnNumber - 1];
      AllSpawnData[index_SpawnType].spawns[index_SpawnNumber - 1] = temp;
      refreshSpawnData(index_SpawnType);
    }
    divForOtherBox.appendChild(upArrow);
  }

  if (!hideArrows && haveDownArrow) {
    let downArrow = document.createElement("button");
    downArrow.innerHTML += arrowDownwardSVG;
    downArrow.classList.add("AdvancedOnly");
    downArrow.onclick = function() {
      this.blur();
      let temp = AllSpawnData[index_SpawnType].spawns[index_SpawnNumber];
      AllSpawnData[index_SpawnType].spawns[index_SpawnNumber] = AllSpawnData[index_SpawnType].spawns[index_SpawnNumber + 1];
      AllSpawnData[index_SpawnType].spawns[index_SpawnNumber + 1] = temp;
      refreshSpawnData(index_SpawnType);
    }
    divForOtherBox.appendChild(downArrow);
  }

  if (totalNumSpawns == 1) {
    let pWarning = document.createElement("p");
    pWarning.textContent = "X removed";
    pWarning.appendChild(document.createElement("br"));
    pWarning.appendChild(document.createTextNode("for safety"));
    pWarning.className = "NotAdvancedOnly";
    divForOtherBox.appendChild(pWarning);
  }

  let xMark = document.createElement("button");
  xMark.innerHTML += XSVG;
  if (totalNumSpawns == 1) xMark.className += " AdvancedOnly"
  xMark.onclick = function() {
    this.blur();
    AllSpawnData[index_SpawnType].spawns.splice(index_SpawnNumber, 1);
    refreshSpawnData(index_SpawnType);
  }
  divForOtherBox.appendChild(xMark);

  if (!([3,5,7,9]).includes(index_SpawnType)) {
    let goToButton = document.createElement("button");
    goToButton.innerText = "Look At";
    goToButton.classList.add("ThreeJSOnly");
    goToButton.onclick = function() {
      this.blur();
      LookAtHandler(index_SpawnType, index_SpawnNumber);
    }
    divForOtherBox.appendChild(goToButton);
  }

  return divForOtherBox;
}
function makeSelectVehicleIDs(index, spawnID) {
  const allKnownIDs = ["Arwing/Wolfen", "Wolfen", "Landmaster", "Arwing/Wolfen/Landmaster"];
  const allKnownValues = [1, 2, 3, 6];

  const select = document.createElement("select");
  select.name = "Vehicle_ID_Select";
  for (let j = 0; j < allKnownIDs.length; j++) {
    let option = document.createElement("option");
    option.value = allKnownValues[j];
    option.text = allKnownIDs[j];
    select.appendChild(option);
  }
  select.onchange = function() {
    this.blur();
    let selectedValue = parseInt(select.value);
    AllSpawnData[index].spawns[spawnID].id = selectedValue;
    refreshSpawnData(index);
  }
  select.value = AllSpawnData[index].spawns[spawnID].id;

  return select;
}
function makeSelectWeaponIDs(index, spawnID) {
  const spawnData = AllSpawnData[index].spawns[spawnID];
  const allKnownIDs = ["Homing Launcher", "Grenade", "Sensor Bomb", "Sniper", "Machine Gun", // index: 0 - 4
                      "Missile-Launcher", "Predator Rocket", "Gatling Gun", "Demon Sniper", "Fireburst Pod", // index: 5 - 9
                      "Reversal Weapon", "Booster Pack", "Barrier", "Stealth Suit", "Green Health pack", // index: 10 - 14
                      "Silver Health pack", "Gold Health pack", "Dual Hyper Lasers", "Smart Bombs", "Cluster Bombs", // index: 15 - 19
                      "Silver Ring", "Gold Ring", "Silver Star", "S-Flag Pilot Sized (unloaded in Vs. Mode)", "S-Flag Arwing Sized (unloaded in Vs. Mode)", // index: 20 - 24
                      "One Up Pilot Sized (unloaded in Vs. Mode)", "One Up Arwing Sized (unloaded in Vs. Mode)", "Laser Upgrade", "Silver ring no “supplies”", // index: 25 - 28
                      "Random Weapon 1 (Homing and Missile Launcher, Sniper, Machine Gun, Sensor Bomb, Grenade)", // index: 29
                      "Random Weapon 2 (Gatling Gun, Demon Sniper, Fireburst Pod, Reversal Weapon, Predator Rocket)", // index: 30
                      "Random PowerUp (Booster Pack, All Health Packs, Barrier, Stealth Suit)", // index: 31
                      "Random Vehicle PowerUp (Dual Hyper Lasers, both bombs, both rings, and silver star)"]; // index: 32
  const expectedOnFootWeapon = (index == 6);
  const expectedOnFootPowerUp = (index == 8);
  const expectedVehiclePowerUp = (index == 10);
  
  const select = document.createElement("select");
  select.name = "Item_ID_Select";
  for (let j = 0; j < allKnownIDs.length; j++) {
    const isUnfinished = (allKnownIDs.indexOf("???") != -1 || j == 28);
    const isWeapon = (j <= 10 || j == 29 || j == 30);
    const isOnFootPowerUp = ((j >= 11 & j <= 16) || j == 31);
    const isVehiclePowerUp = ((j >= 17 & j <= 22) || j == 32);

    const option = document.createElement("option");
    option.value = j;
    option.text = allKnownIDs[j];
    if (isUnfinished || (expectedOnFootWeapon && !isWeapon) || (expectedOnFootPowerUp && !isOnFootPowerUp) || (expectedVehiclePowerUp && !isVehiclePowerUp)) {
      option.className = "AdvancedOnly";
    }
    select.appendChild(option);
  }
  select.onchange = function() {
    this.blur();
    let selectedValue = parseInt(select.value);
    spawnData.id = selectedValue;
    refreshSpawnData(index);
  }
  select.value = spawnData.id;

  return select;
}

/* ------------ Display Info from AllSpawnData ------------ */

function MakeDetailForASpawn(index) {
  const divContainer = document.createElement("div");

  const details = document.createElement("details");
  details.dataset.matchingIndex = index;

  // show summary for text like "Player - Pilot Spawns (2)"
  const summary = DOM_addAny("summary", {
    "innerText": getHeaderNameOfSpawn(index)
  });
  summary.addEventListener('click', (e) => {
    const toExpand = !details.open;
    DisplayOneSpawnDataFromScratch(index, toExpand);
    if (index != 0 && AllSpawnData[index-1].type == "Spawn Limit") {
      refreshSpawnData(index-1);
    }
    refreshSpawnData(index);
  });
  details.appendChild(summary);

  // show icon
  const isArrowIcon = AllSpawnData[index].type.includes("Player") || AllSpawnData[index].type.includes("Vehicle");
  const iconContainer = DOM_addAny("span", { "className": "ThreeJSIconOutline" });
  const icon = document.createElement("div");
  icon.id = `3DKey_LeftSide_Icon_${index.toString(10).padStart(2, "0")}`;
  icon.classList.add(isArrowIcon ? "arrow" : "circle" );
  iconContainer.appendChild(icon);
  // function "showAllKeysIn3DViewer" also fills in color
  if (document.getElementById("ThreeJSRenderedCheckMark").checked) {
    const iconColor = `#${SpawnVisuals[index].color.toString(16).padStart(6, '0')}`;
    icon.style.background = iconColor;
  }

  // show all SVG buttons on right hand side
  const makeButtonWithSVG= function(svg, title) {
    const toReturn = document.createElement("button");
    toReturn.innerHTML += svg;
    toReturn.title = title;
    return toReturn;
  }
  const SVGContainer = DOM_addAny("div", { "className": "FileQuickOptions" });
  SVGContainer.appendChild(makeButtonWithSVG(eyeInvisibleSVG, "Show in 3D View"));
  SVGContainer.appendChild(makeButtonWithSVG(eyeVisibleSVG, "Hide in 3D View"));
  SVGContainer.appendChild(makeButtonWithSVG(LocationAdd, "Quick Add (Camera Position)"));
  SVGContainer.appendChild(makeButtonWithSVG(CameraAdd, "Quick Add (Looking At)"));
  SVGContainer.appendChild(iconContainer);
  SVGContainer.appendChild(makeButtonWithSVG(XSVG, "Delete Spawn"));
  const allSVGs = SVGContainer.getElementsByTagName("button");
  //    Make Element Visible (3d view)
  allSVGs[0].classList.add("ThreeJSOnly");
  allSVGs[0].addEventListener('click', (e) => {
    toggleRenderIndex(index, true, e.shiftKey);
  });
  allSVGs[0].id = `3DKey_LeftSide_Crossed_${index.toString(10).padStart(2, "0")}`;
  //    Make Element invisible (3d view)
  allSVGs[1].classList.add("ThreeJSOnly");
  allSVGs[1].addEventListener('click', (e) => {
    toggleRenderIndex(index, false, e.shiftKey);
  });
  allSVGs[1].id = `3DKey_LeftSide_Open_${index.toString(10).padStart(2, "0")}`;
  //    Hide proper eye
  if (document.getElementById("ThreeJSRenderedCheckMark").checked) {
    allSVGs[0 + !SpawnVisuals[index].render].style.display = "none";
  } else {
    allSVGs[0].style.display = "none";
  }
  //    Quick Adds
  allSVGs[2].classList.add("ThreeJSOnly");
  allSVGs[3].classList.add("ThreeJSOnly");
  allSVGs[2].addEventListener('click', (e) => {
    quickAdd(index);
  });
  allSVGs[3].addEventListener('click', (e) => {
    quickAdd_LookingAt(index);
  });
  //    Delete Element
  if (index < 12) allSVGs[4].style.display = "none";
  allSVGs[4].addEventListener('click', (e) => {
    AllSpawnData.splice(index, 1);
    if (document.getElementById("ThreeJSRenderedCheckMark").checked) {
      SpawnVisuals.splice(index, 1);
      forceRedoLookingAt = true;
    }
    DisplayAllSpawnDataFromScratch();
  });

  divContainer.appendChild(details);
  divContainer.appendChild(SVGContainer);
  return divContainer;
}

function DisplayOneSpawnDataFromScratch(index, expand) {
  // delete elements if collapsing
  const detailNumber = AllSpawnData.slice(0, index + 1).filter(spawn => !spawn.name.includes("Limit")).length;
  const details = document.getElementById("SpawnDetails").getElementsByTagName("details")[detailNumber - 1];
  console.assert(!expand || details.children.length == 1);
  if (!expand) {
    for (let i = 0; i < details.children.length; i++) {
      const child = details.children[i];
      if (child.tagName.toLowerCase() !== "summary") {
        details.removeChild(child);
        i--;
      }
    }
    return;
  }

  // various setup
  const toAdd = DOM_addAny("div", { "className": "DetailsContent" });
  const addGridAndButtons = function(index, gridClass, isLimit) {
    const toReturn = document.createDocumentFragment();

    const grid = DOM_addAny("div", { "className": gridClass });
    toReturn.appendChild(grid);

    const buttonContainer = DOM_addAny("div", { "className": "addNewRow" });
    const buttonAdd = DOM_addAny("button", { "innerText": isLimit ? "Add New Limit" : "Add New Spawn", "className": isLimit ? "AdvancedOnly" : "" });
    buttonAdd.addEventListener('click', (e) => {
      addNewSpawn_defaults(index);
      refreshSpawnData(index);
    });
    buttonContainer.appendChild(buttonAdd);
    if (!isLimit) {
      const buttonQuickCamera = DOM_addAny("button", { "innerText": "Quick Add (Camera Position)", "className": "ThreeJSOnly" });
      buttonQuickCamera.addEventListener('click', (e) => {
        quickAdd(index);
      });
      buttonContainer.appendChild(buttonQuickCamera);
      const buttonQuickCollide = DOM_addAny("button", { "innerText": "Quick Add (Looking At)", "className": "ThreeJSOnly" });
      buttonQuickCollide.addEventListener('click', (e) => {
        quickAdd_LookingAt(index);
      });
      buttonContainer.appendChild(buttonQuickCollide);
    }
    toReturn.appendChild(buttonContainer);

    return toReturn;
  }

  // add text to see on front end
  if (index != 0 && AllSpawnData[index-1].name.indexOf("Limit") != -1) {
    toAdd.appendChild(DOM_addAny("h2", { "innerText": "Spawn Limit" }));
    const ul = document.createElement("ul");
    ul.appendChild(DOM_addAny("li", { "innerText": "Depending on the number of players in the game, only a set amount of this spawn can exist at a time." }));
    ul.appendChild(DOM_addAny("li", { "innerText": "Values above 127 have inconsistent behavior depending on the map.", "className": "NotAdvancedOnly" }));
    ul.appendChild(DOM_addAny("li", { "innerText": "This value can be read as unsigned or signed depending on the map. This causes problems with values bigger than 127.", "className": "AdvancedOnly" }));
    toAdd.appendChild(ul);
    toAdd.appendChild(addGridAndButtons(index-1, "gridOfSpawnInfoGeneric grid_SpawnLimitType", true));
  }

  toAdd.appendChild(DOM_addAny("h2", { "innerText": "Spawn Locations And Details" }));
  const ul = document.createElement("ul");
  ul.appendChild(DOM_addAny("li", { "innerText": "This table includes the locations and other information for the selected spawn type." }));
  switch (AllSpawnData[index].type) {
    case "Player Spawn":
      ul.appendChild(DOM_addAny("li", { "innerText": "This specific spawn is for when the player spawns in and contains a location and angle in degrees." }));
      ul.appendChild(DOM_addAny("li", { "innerText": "Since you are in advanced mode you can set the unused 2 bytes within the angle to whatever you need.", "className": "AdvancedOnly" }));
      toAdd.appendChild(ul);
      toAdd.appendChild(addGridAndButtons(index, "gridOfSpawnInfoGeneric grid_PlayerSpawnType", false));
      break;
    case "Vehicle Spawn":
      ul.appendChild(DOM_addAny("li", { "innerText": "This specific spawn is for unoccupied vehicles. These contain a position, angle in degrees, and type of vehicle(s) to spawn in there." }));
      ul.appendChild(DOM_addAny("li", { "innerText": "Vehicles won't spawn within 10 or so units from each other even when below the spawn limit." }));
      toAdd.appendChild(ul);
      toAdd.appendChild(addGridAndButtons(index, "gridOfSpawnInfoGeneric grid_VehicleSpawnType", false));
      break;
    case "Weapon Spawn":
      ul.appendChild(DOM_addAny("li", { "innerText": "This specific spawn is for items and powerups you find around the map. These contain a position and type of weapon/powerup to spawn." }));
      ul.appendChild(DOM_addAny("li", { "innerText": "Pilot weapons will spawn the on closest floor below it even if placed up far in the sky." }));
      ul.appendChild(DOM_addAny("li", { "innerText": "The spawn limit can be ignored when mixing items not suited for this section. Therefore you can only do that in Advanced Mode." }));
      toAdd.appendChild(ul);
      toAdd.appendChild(addGridAndButtons(index, "gridOfSpawnInfoGeneric grid_WeaponSpawnType", false));
      break;
    case "Crown Spawn":
      ul.appendChild(DOM_addAny("li", { "innerText": "This specific spawn is for crown exclusive to its one game mode." }));
      ul.appendChild(DOM_addAny("li", { "innerText": "Just like the pilot items it spawns on the closest floor below it." }));
      toAdd.appendChild(ul);
      toAdd.appendChild(addGridAndButtons(index, "gridOfSpawnInfoGeneric grid_CrownSpawnType", false));
      break;
    case "Custom 16 bytes":
      ul.appendChild(DOM_addAny("li", { "innerText": "This is a spawn that has no effect on the game." }));
      ul.appendChild(DOM_addAny("li", { "innerText": "This only exists in case someone wants a new category for their own mod." }));
      toAdd.appendChild(ul);
      toAdd.appendChild(addGridAndButtons(index, "gridOfSpawnInfoGeneric grid_Custom16Type", false));
      break;
    default:
      console.error("Invalid spawn type:", AllSpawnData[index].type);
      break;
  }

  details.appendChild(toAdd);
}
function refreshSpawnData(index, recalculate = true) {
  const isLimit = AllSpawnData[index].type == "Spawn Limit";
  const detailNumber = AllSpawnData.slice(0, index + 1).filter(spawn => !spawn.name.includes("Limit")).length + (isLimit);
  const details = document.getElementById("SpawnDetails").getElementsByTagName("details")[detailNumber - 1];
  const RelevantSummaryElement = details.getElementsByTagName("summary")[0];
  if (!isLimit)
    RelevantSummaryElement.textContent = AllSpawnData[index].name + " (" + AllSpawnData[index].spawns.length + ")"

  let spawnType = AllSpawnData[index].type;
  switch (spawnType) {
    case "Player Spawn":
      refreshSpawnData_PlayerSpawn(index, details);
      break;
    case "Vehicle Spawn":
      refreshSpawnData_VehicleSpawn(index, details);
      break;
    case "Weapon Spawn":
      refreshSpawnData_WeaponSpawn(index, details);
      break;
    case "Crown Spawn":
      refreshSpawnData_CrownSpawn(index, details);
      break;
    case "Spawn Limit":
      refreshSpawnData_SpawnLimit(index, details);
      break;
    case "Custom 16 bytes":
      refreshSpawnData_Custom16Type(index, details);
      break;
    default:
      console.error("Unknown spawn type:", spawnType);
  }

  if (recalculate) {
    recalculateFileContents();
    if (document.getElementById("ThreeJSRenderedCheckMark").checked)
      makeAllShapesFromScratch();
  }
  wasFileChanged = true;
  focusOnElement(lastFocusedPath);
}
function refreshSpawnData_CrownSpawn(index, details) {
  if (AllSpawnData[index].type != "Crown Spawn") {
    console.error("Tried to refresh crown spawn data, but type is not crown spawn! Type: " + AllSpawnData[index].type);
    return;
  }

  const spawnData = AllSpawnData[index].spawns;  
  const isLimitBeforeIt = (index > 0 && AllSpawnData[index-1].type == "Spawn Limit");
  const gridDiv = details.getElementsByClassName("gridOfSpawnInfoGeneric")[isLimitBeforeIt ? 1 : 0];
  if (!gridDiv) return; // the appropriate data isn't expanded on the left side
  const frag = document.createDocumentFragment();

  // do top row
  const row1Text = ["#", "X position", "Y position", "Z position", "Unused 4 Bytes", "Other"];
  const row1AdvancedMode = [false, false, false, false, true, false];
  for (let i = 0; i < row1Text.length; i++) {
    frag.appendChild(makePTagOfText(row1Text[i], row1AdvancedMode[i]));
  }

  // add new elements for each spawn
  for (let i = 0; i < spawnData.length; i++) {
    // row number
    frag.appendChild(makePTagOfText(i+1, false));

    // x y and z pos manipulation
    frag.appendChild(makePositionElements(spawnData[i].x_pos, index, i, "x_pos"));
    frag.appendChild(makePositionElements(spawnData[i].y_pos, index, i, "y_pos"));
    frag.appendChild(makePositionElements(spawnData[i].z_pos, index, i, "z_pos"));

    // unused 4 bytes
    let divForUnused4Bytes = document.createElement("div");
    divForUnused4Bytes.className = "AdvancedOnly";
    divForUnused4Bytes.appendChild(makeFixedNumInput(spawnData[i].unused_4_bytes, -2147483648, 4294967295, 1, index, i, "unused_4_bytes"));
    frag.appendChild(divForUnused4Bytes);

    // Other Box
    frag.appendChild(makeOtherBox(i != 0, i+1 != spawnData.length, index, i, spawnData.length));
  }

  gridDiv.replaceChildren(frag);
}
function refreshSpawnData_WeaponSpawn(index, details) {
  if (AllSpawnData[index].type != "Weapon Spawn") {
    console.error("Tried to refresh weapon spawn data, but type is not weapon spawn! Type: " + AllSpawnData[index].type);
    return;
  }

  const spawnData = AllSpawnData[index].spawns;  
  const isLimitBeforeIt = (index > 0 && AllSpawnData[index-1].type == "Spawn Limit");
  const gridDiv = details.getElementsByClassName("gridOfSpawnInfoGeneric")[isLimitBeforeIt ? 1 : 0];
  if (!gridDiv) return; // the appropriate data isn't expanded on the left side
  const frag = document.createDocumentFragment();

  // do top row
  const row1Text = ["#", "X position", "Y position", "Z position", "Item", "Other"];
  const row1AdvancedMode = [false, false, false, false, false, false];
  for (let i = 0; i < row1Text.length; i++) {
    frag.appendChild(makePTagOfText(row1Text[i], row1AdvancedMode[i]));
  }

  // add new elements for each spawn
  for (let i = 0; i < spawnData.length; i++) {
    // row number
    frag.appendChild(makePTagOfText(i+1, false));

    // x y and z pos manipulation
    frag.appendChild(makePositionElements(spawnData[i].x_pos, index, i, "x_pos"));
    frag.appendChild(makePositionElements(spawnData[i].y_pos, index, i, "y_pos"));
    frag.appendChild(makePositionElements(spawnData[i].z_pos, index, i, "z_pos"));

    // ID
    const divForID = document.createElement("div");
    const valueInput = makeFixedNumInput(spawnData[i].id, -2147483648, 4294967295, 1, index, i, "id");
    valueInput.className = "AdvancedOnly";
    valueInput.value = spawnData[i].id;
    divForID.appendChild(makeSelectWeaponIDs(index, i));
    divForID.appendChild(makePTagOfText("Raw Value:", true));
    divForID.appendChild(valueInput);
    frag.appendChild(divForID);

    // Other Box
    frag.appendChild(makeOtherBox(i != 0, i+1 != spawnData.length, index, i, spawnData.length));
  }

  gridDiv.replaceChildren(frag);
}
function refreshSpawnData_VehicleSpawn(index, details) {
  if (AllSpawnData[index].type != "Vehicle Spawn") {
    console.error("Tried to refresh vehicle spawn data, but type is not vehicle spawn! Type: " + AllSpawnData[index].type);
    return;
  }

  const spawnData = AllSpawnData[index].spawns;  
  const isLimitBeforeIt = (index > 0 && AllSpawnData[index-1].type == "Spawn Limit");
  const gridDiv = details.getElementsByClassName("gridOfSpawnInfoGeneric")[isLimitBeforeIt ? 1 : 0];
  if (!gridDiv) return; // the appropriate data isn't expanded on the left side
  const frag = document.createDocumentFragment();

  // do top row
  const row1Text = ["#", "X position", "Y position", "Z position", "Angle", "Vehicle(s)", "Other"];
  const row1AdvancedMode = [false, false, false, false, false, false, false];
  for (let i = 0; i < row1Text.length; i++) {
    frag.appendChild(makePTagOfText(row1Text[i], row1AdvancedMode[i]));
  }

  // add new elements for each spawn
  for (let i = 0; i < spawnData.length; i++) {
    // row number
    frag.appendChild(makePTagOfText(i+1, false));

    // x y and z pos manipulation
    frag.appendChild(makePositionElements(spawnData[i].x_pos, index, i, "x_pos"));
    frag.appendChild(makePositionElements(spawnData[i].y_pos, index, i, "y_pos"));
    frag.appendChild(makePositionElements(spawnData[i].z_pos, index, i, "z_pos"));

    // angle
    let divForAngle = document.createElement("div");
    divForAngle.appendChild(makeFixedNumInput(spawnData[i].angle, 0, 65535, 1, index, i, "angle"));
    frag.appendChild(divForAngle);

    // ID
    const divForID = document.createElement("div");
    divForID.appendChild(makeSelectVehicleIDs(index, i));
    divForID.appendChild(makePTagOfText("Raw Value:", true));
    const valueInput = makeFixedNumInput(spawnData[i].id, -32768, 65535, 1, index, i, "id");
    valueInput.className = "AdvancedOnly";
    valueInput.value = spawnData[i].id;
    divForID.appendChild(valueInput);
    frag.appendChild(divForID);

    // Other Box
    frag.appendChild(makeOtherBox(i != 0, i+1 != spawnData.length, index, i, spawnData.length));
  }

  gridDiv.replaceChildren(frag);
}
function refreshSpawnData_SpawnLimit(index, details) {
  if (AllSpawnData[index].type != "Spawn Limit") {
    console.error("Tried to refresh spawn limit data, but type is not spawn limit! Type: " + AllSpawnData[index].type);
    return;
  }

  const spawnData = AllSpawnData[index].spawns;  
  const isLimitBeforeIt = (index > 0 && AllSpawnData[index-1].type == "Spawn Limit");
  const gridDiv = details.getElementsByClassName("gridOfSpawnInfoGeneric")[isLimitBeforeIt ? 1 : 0];
  if (!gridDiv) return; // the appropriate data isn't expanded on the left side
  const frag = document.createDocumentFragment();

  // do top row
  const row1Text = ["Number of Players", "Maximum Spawn Count", "Other"];
  const row1AdvancedMode = [false, false, true];
  for (let i = 0; i < row1Text.length; i++) {
    frag.appendChild(makePTagOfText(row1Text[i], row1AdvancedMode[i]));
  }

  // add new elements for each spawn
  for (let i = 0; i < spawnData.length; i++) {
    // row number
    frag.appendChild(makePTagOfText(i+1, i == 0));

    // max amount of spawns manipulation
    const divForAmt = document.createElement("div");
    divForAmt.appendChild(makeFixedNumInput(spawnData[i].val, 0, 255, 1, index, i, "val"));
    if (i == 0) { divForAmt.className = "AdvancedOnly"; }
    frag.appendChild(divForAmt);

    // Other Box
    const otherBox = makeOtherBox(i != 0, i+1 != spawnData.length, index, i, spawnData.length, true);
    otherBox.classList.add("AdvancedOnly");
    frag.appendChild(otherBox);
  }

  gridDiv.replaceChildren(frag);
}
function refreshSpawnData_PlayerSpawn(index, details) {
  if (AllSpawnData[index].type != "Player Spawn") {
    console.error("Tried to refresh player spawn data, but type is not Player Spawn! Type: " + AllSpawnData[index].type);
    return;
  }

  const spawnData = AllSpawnData[index].spawns;  
  const isLimitBeforeIt = (index > 0 && AllSpawnData[index-1].type == "Spawn Limit");
  const gridDiv = details.getElementsByClassName("gridOfSpawnInfoGeneric")[isLimitBeforeIt ? 1 : 0];
  if (!gridDiv) return; // the appropriate data isn't expanded on the left side
  const frag = document.createDocumentFragment();

  // do top row
  const row1Text = ["#", "X position", "Y position", "Z position", "Unused 2 Bytes", "Angle", "Other"];
  const row1AdvancedMode = [false, false, false, false, true, false, false];
  for (let i = 0; i < row1Text.length; i++) {
    frag.appendChild(makePTagOfText(row1Text[i], row1AdvancedMode[i]));
  }

  // add new elements for each spawn
  for (let i = 0; i < spawnData.length; i++) {
    // row number
    frag.appendChild(makePTagOfText(i+1, false));

    // x y and z pos manipulation
    frag.appendChild(makePositionElements(spawnData[i].x_pos, index, i, "x_pos"));
    frag.appendChild(makePositionElements(spawnData[i].y_pos, index, i, "y_pos"));
    frag.appendChild(makePositionElements(spawnData[i].z_pos, index, i, "z_pos"));

    // unused 2 bytes
    const divForUnused2Bytes = document.createElement("div");
    divForUnused2Bytes.className = "AdvancedOnly";
    divForUnused2Bytes.appendChild(makeFixedNumInput(spawnData[i].unused_2_bytes, -32768, 65535, 1, index, i, "unused_2_bytes"));
    frag.appendChild(divForUnused2Bytes);

    // angle
    const divForAngle = document.createElement("div");
    divForAngle.appendChild(makeFixedNumInput(spawnData[i].angle, 0, 65535, 1, index, i, "angle"));
    frag.appendChild(divForAngle);

    // Other Box
    frag.appendChild(makeOtherBox(i != 0, i+1 != spawnData.length, index, i, spawnData.length));
  }

  gridDiv.replaceChildren(frag);
}
function refreshSpawnData_Custom16Type(index, details) {
  if (AllSpawnData[index].type != "Custom 16 bytes") {
    console.error("Tried to refresh Custom 16 bytes data, but type is not Custom 16 bytes! Type: " + AllSpawnData[index].type);
    return;
  }

  const spawnData = AllSpawnData[index].spawns;  
  const isLimitBeforeIt = (index > 0 && AllSpawnData[index-1].type == "Spawn Limit");
  const gridDiv = details.getElementsByClassName("gridOfSpawnInfoGeneric")[isLimitBeforeIt ? 1 : 0];
  if (!gridDiv) return; // the appropriate data isn't expanded on the left side
  const frag = document.createDocumentFragment();

  // do top row
  const row1Text = ["#", "X position", "Y position", "Z position", "Byte 13", "Byte 14", "Byte 15", "Byte 16", "Other"];
  const row1AdvancedMode = [false, false, false, false, false, false, false, false, false];
  for (let i = 0; i < row1Text.length; i++) {
    frag.appendChild(makePTagOfText(row1Text[i], row1AdvancedMode[i]));
  }

  // add new elements for each spawn
  for (let i = 0; i < spawnData.length; i++) {
    // row number
    frag.appendChild(makePTagOfText(i+1, false));

    // x y and z pos manipulation
    frag.appendChild(makePositionElements(spawnData[i].x_pos, index, i, "x_pos"));
    frag.appendChild(makePositionElements(spawnData[i].y_pos, index, i, "y_pos"));
    frag.appendChild(makePositionElements(spawnData[i].z_pos, index, i, "z_pos"));

    // byte 13
    const byte13Div = document.createElement("div");
    byte13Div.appendChild(makeFixedNumInput(spawnData[i].byte_13, -128, 255, 1, index, i, "byte_13"));
    frag.appendChild(byte13Div);

    // byte 14
    const byte14Div = document.createElement("div");
    byte14Div.appendChild(makeFixedNumInput(spawnData[i].byte_14, -128, 255, 1, index, i, "byte_14"));
    frag.appendChild(byte14Div);

    // byte 15
    const byte15Div = document.createElement("div");
    byte15Div.appendChild(makeFixedNumInput(spawnData[i].byte_15, -128, 255, 1, index, i, "byte_15"));
    frag.appendChild(byte15Div);

    // byte 16
    const byte16Div = document.createElement("div");
    byte16Div.appendChild(makeFixedNumInput(spawnData[i].byte_16, -128, 255, 1, index, i, "byte_16"));
    frag.appendChild(byte16Div);

    // Other Box
    frag.appendChild(makeOtherBox(i != 0, i+1 != spawnData.length, index, i, spawnData.length));
  }

  gridDiv.replaceChildren(frag);
}

function DisplayAllSpawnDataFromScratch() {
  // since everything is removed and added again, we need to remember which spawn types were opened
  let OpenedDetails = new Array(AllSpawnData.length).fill(false);
  const allDetails = document.getElementById("SpawnDetails").getElementsByTagName("details");
  for (let i = 0; i < Math.min(allDetails.length, AllSpawnData.length); i++) {
    OpenedDetails[i] = allDetails[i].open;
  }

  // For 3D viewer (if even present)
  if (document.getElementById("ThreeJSRenderedCheckMark").checked) {
    ensureSpawnVisualsIsCorrectSize();
    makeAllShapesFromScratch();
    showAllKeysIn3DViewer();
  }

  // remove and add everything again
  const frag = document.createDocumentFragment();
  for (let i = 0; i < AllSpawnData.length; i++) {
    if (AllSpawnData[i].name.indexOf("Limit") != -1)
      continue;
    frag.appendChild(MakeDetailForASpawn(i));
  }
  document.getElementById("SpawnDetails").replaceChildren(frag);
  recalculateFileContents();

  // Reopen details the user already opened
  const newDetails = document.getElementById("SpawnDetails").getElementsByTagName("details");
  for (let i = 0; i < newDetails.length; i++) {
    if (!OpenedDetails[i]) continue;
    newDetails[i].getElementsByTagName("summary")[0].click();
  }

  focusOnElement(lastFocusedPath);
}

// ---------------------------- File Logic  --------------------------

function updateFileNum(newFilNum) {
  fileNum = newFilNum;
  document.getElementById("MapSelector").value = newFilNum;
  let mapName = document.getElementById("MapSelector").selectedOptions[0].text;
  mapName = mapName.substring(0, mapName.indexOf("(")-1).trim();
  if (mapName == "----") mapName = "all maps"

  allButtons = document.getElementById("ButtonsAtBottomOfScreen").getElementsByTagName("button");
  allButtons[0].innerText = "Download (" + fileNumToStr() + ".bin)";
  allButtons[1].innerText = "Copy as Gecko code into Clipboard (" + mapName + ")";
}

function fileChange(file) {
  if (file == undefined) { return; }

  let filename = file.name;
  valid = /_vs_A[0-9]{2}.bin$/.test(filename);
  if (!valid) {
    let response = confirm("The file name '" + filename + "' seems incorrect. Are you sure you want to proceed?");
    if (!response) { return; }
  }
  let newFileNum = parseInt(filename.replace(/\D+/g, ''));
  if (isNaN(newFileNum) || newFileNum == undefined || newFileNum < 0 || newFileNum > 17) newFileNum = 0;
  updateFileNum(newFileNum);

  let mapName = document.getElementById("MapSelector").selectedOptions[0].text;
  mapName = mapName.substring(0, mapName.indexOf("(")-1).trim();
  
  document.getElementById('labelFile').innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" height="80px" viewBox="0 -960 960 960" width="80px" fill="var(--font-color)"><path d="M450-313v-371L330-564l-43-43 193-193 193 193-43 43-120-120v371h-60ZM220-160q-24 0-42-18t-18-42v-143h60v143h520v-143h60v143q0 24-18 42t-42 18H220Z"/></svg>'
  document.getElementById('labelFile').appendChild(document.createTextNode(filename + " (Detected Map: " + mapName + ")"));
  parseFile(file);
  document.getElementById("file").value = "";
}
function parseFile(file) {
  const reader = new FileReader();
  reader.onload = function (e) {
    let AllSpawnData_backup = JSON.parse(JSON.stringify(AllSpawnData));
    const view = new DataView(e.target.result);
    initializeSpawnData(false);

    const totalNumberSpawns = view.getUint32(0);
    let warnedAboutSize = false;
    // First 12 vanilla spawns
    for (let i = 0; i < Math.min(12, totalNumberSpawns); i++) {
      let neededOffset = view.getUint32(4+(4*i));
      const numberOfSpawns = view.getUint32(4+(12*4)+(4*i));

      if (!warnedAboutSize && (numberOfSpawns > 30 || totalNumberSpawns > 30)) {
        let response = confirm("There seems to be a lot of spawns to load (" + numberOfSpawns + " spawn types with one having " + totalNumberSpawns + " spawns). You sure you want to continue?");
        if (!response) {
          AllSpawnData = AllSpawnData_backup;
          return;
        }
      }

      for (let j = 0; j < numberOfSpawns; j++) {
        try {
          switch (AllSpawnData[i].type) {
            case "Player Spawn":
            case "Vehicle Spawn":
              addNewSpawn(i, view.getFloat32(neededOffset), view.getFloat32(neededOffset + 4), view.getFloat32(neededOffset + 8), view.getUint16(neededOffset + 12), view.getUint16(neededOffset + 14));
              break;
            case "Weapon Spawn":
            case "Crown Spawn":
              addNewSpawn(i, view.getFloat32(neededOffset), view.getFloat32(neededOffset + 4), view.getFloat32(neededOffset + 8), view.getUint32(neededOffset + 12));
              break;
            case "Spawn Limit":
              addNewSpawn(i, view.getUint8(neededOffset));
              break;
            case "Custom 16 bytes":
            default:
              AllSpawnData = AllSpawnData_backup;
              console.error("Unknown/Invalid spawn type:", AllSpawnData[i].type);
              return;
          }
        } catch (error) {
          console.error(error);
          alert("Error loading your file, It's probably just an invalid file.\n" + error);
          AllSpawnData = AllSpawnData_backup;
          return;
        }
        neededOffset += AllSpawnData[i].byte_length;
      }
    }

    // Any Custom spawns if user is loading their own file they made from this site
    for (let i = 12; i < totalNumberSpawns; i++) {
      addCustom16BytesToSpawnData(false);
      let neededOffset = view.getUint32(4+(12*8)+(8*(i-12)));
      const numberOfSpawns = view.getUint32(4+(12*8)+(8*(i-12))+4);
      for (let j = 0; j < numberOfSpawns; j++) {
        switch (AllSpawnData[i].type) {
          case "Custom 16 bytes":
            addNewSpawn(i, view.getFloat32(neededOffset), view.getFloat32(neededOffset + 4), view.getFloat32(neededOffset + 8), view.getUint8(neededOffset + 12), view.getUint8(neededOffset + 13), view.getUint8(neededOffset + 14), view.getUint8(neededOffset + 15));
            break;
          case "Player Spawn":
          case "Vehicle Spawn":
          case "Weapon Spawn":
          case "Crown Spawn":
          case "Spawn Limit":
          default:
            AllSpawnData = AllSpawnData_backup;
            console.error("Unknown/Invalid spawn type:", AllSpawnData[i].type);
            return;
        }
        neededOffset += AllSpawnData[i].byte_length;
      }
    }
    DisplayAllSpawnDataFromScratch();
    wasFileChanged = false;
  };
  reader.readAsArrayBuffer(file);
}
function dropHandler(ev) {  
  ev.preventDefault();
  fileChange(ev.dataTransfer.items[0].getAsFile());
}

/* --------------------------------- Buttons on left half of screen ------------------------------ */ 

function ResetAllSpawns() {
  let response = confirm("Reset all spawns (this can not be undone)?");
  if (!response) { return; }
  initializeSpawnData();
  DisplayAllSpawnDataFromScratch();
  wasFileChanged = false;
}

function ChangeAllDetails(expand) {
  let details = document.querySelectorAll("#SpawnDetails details");
  for (let i = 0; i < details.length; i++) {
    if (details[i].open == expand) continue;
    details[i].getElementsByTagName("summary")[0].click();
  }
}

function AddCustomSpawn() {
  this.blur();
  addCustom16BytesToSpawnData();
  DisplayAllSpawnDataFromScratch();
}

// --------------------------------- Downloading Logic ------------------------------- */

function fileNumToStr() {
  return "_vs_A" + ((""+fileNum).padStart(2, "0"));
}
function downloadBin() {
  const blob = new Blob([fileDownloadContents], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = fileNumToStr()+".bin";
  document.body.appendChild(a);
  a.click();

  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  wasFileChanged = false;
}
function geckoCodeCopy() {
  const MapIDstr = (""+((fileNum-1) & 0xFF).toString(16).toUpperCase()).padStart(2, "0")
  let toSetClipboard = "";
  let startingAddress;
  if (GameVersion == 0) { // USA
    toSetClipboard = "282A2C9C FF000001\n20D40974 0000000D\n";
    if (MapIDstr != "FF") toSetClipboard += "282A2C9E 00FF" + MapIDstr + "00\n";
    startingAddress = 0x802A50C0;
  }
  if (GameVersion == 1) { // Japan
    toSetClipboard = "282A72DC FF000001\n20D44F54 0000000D\n"
    if (MapIDstr != "FF") toSetClipboard += "282A72DE 00FF" + MapIDstr + "00\n";
    startingAddress = 0x802A9700;
  } 
  if (GameVersion == 2) { // PAL
    toSetClipboard = "282BD05C FF000001\n20D796D4 0000000D\n"
    if (MapIDstr != "FF") toSetClipboard += "282BD05E 00FF" + MapIDstr + "00\n";
    startingAddress = 0x802BF480;
  }

  toSetClipboard += "06"+(startingAddress&0xFFFFFF).toString(16).toUpperCase() + " " + (fileDownloadContents.byteLength.toString(16).toUpperCase().padStart(8, "0"));
  const view = new DataView(fileDownloadContents);
  for (let i = 0; i < fileDownloadContents.byteLength; i++) {
    if (i % 8 == 0) { toSetClipboard += "\n"; }
    else if (i % 4 == 0) { toSetClipboard += " "; }
    toSetClipboard += view.getUint8(i).toString(16).toUpperCase().padStart(2, "0");
  }
  
  if (MapIDstr != "FF") toSetClipboard += "\nE2000003 00000000"
  else                  toSetClipboard += "\nE2000002 00000000"

  let mapName = document.getElementById("MapSelector").selectedOptions[0].text;
  mapName = mapName.substring(0, mapName.indexOf("(")-1).trim();

  let advancedModeText = "";
  if (advancedMode) {
    advancedModeText = "\n\nCode Explanation: First line check if in Vs mode, second line checks if on the loading screen menu,";
    if (MapIDstr != "FF") advancedModeText += "third line checks if map id is the map you wanted,";
    advancedModeText += " the last line is to end all if statements, and everything in between is for setting the proper memory addresses to the values they need to be to load this file.";
  }

  navigator.clipboard.writeText(toSetClipboard)
  .then(() => {
    if (MapIDstr != "FF") alert("Success! It will only work for the map: " + mapName + "." + advancedModeText);
    else                  alert("Success! It will work for all maps." + advancedModeText);
  })
  .catch(err => {
    alert(`Failed to copy to clipboard. Error: ${err}`);
  });
}
function downloadJSON() {
  const jsonString = JSON.stringify(AllSpawnData, null, 2);
  const blob = new Blob([jsonString], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = fileNumToStr()+".json";
  document.body.appendChild(a);
  a.click();

  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  wasFileChanged = false;
}

/* ------------ General Purpose Functions ------------ */

// chatGPT function
function floatToHex(float) {
  const view = new DataView(new ArrayBuffer(4));
  view.setFloat32(0, float, false); // false = big-endian
  return [...new Uint8Array(view.buffer)]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}
// chatGPT function
function hexToFloat(hex) {
  if (hex.length !== 8) {
    throw new Error("Hex must be exactly 8 characters (4 bytes)");
  }
  const bytes = new Uint8Array(4);
  for (let i = 0; i < 4; i++) {
    bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  const view = new DataView(bytes.buffer);
  return view.getFloat32(0, false); // false = big-endian
}

function clampValue(initial, min, max) {
  let value = initial;
  if (isNaN(value)) {
    value = 0;
  }
  value = Math.max(min, Math.min(max, value));
  return value;
}

/* ------------ On GameMode change ------------ */

function updateGeckoCodes() {
  const fourVeh = document.getElementById("4VehCode");
  const rev = document.getElementById("ReversalCode");
  const rules = document.getElementById("AllRulesCode");
  fourVeh.replaceChildren();
  rev.replaceChildren();
  rules.replaceChildren();
  
  let fourVeh_text = [];
  let rev_text = [];
  let allrules_text = [];
  if (GameVersion == 0) { // USA
    fourVeh_text = ["282A2C9C FF000001", "002A2E45 000000FF", "E2000001 00000000"];
    rev_text = ["002A658A 00000001", "C2084D04 00000005", "2C1D000A 4082001C", "A0DE023A 38C60001", "2C060003 41800008", "38C00003 B0DE023A", "887E01FA 00000000"];
    allrules_text = [
      "20D40974 00000024",
      "4A000000 802238BC",
      "6000000F 00000000",
      "10000006 00000007",
      "5A010000 00000014",
      "62000000 00000000",
      "4A000000 8021D06C",
      "6000000F 00000000",
      "10000000 0000000F",
      "16000002 00000005",
      "0F000000 01000000",
      "5A010000 00000007",
      "62000000 00000000",
      "E2000001 00000000",
      "C201ED80 00000004",
      "2C040001 40820010",
      "2C080004 40820008",
      "38630001 7C034800",
      "60000000 00000000"
    ];
  }
  if (GameVersion == 1) { // Japan
    fourVeh_text = ["282A72DC FF000001", "002A7485 000000FF", "E2000001 00000000"];
    rev_text = ["002AABCA 00000001", "C2084604 00000005", "2C1D000A 4082001C", "A0DE023A 38C60001", "2C060003 41800008", "38C00003 B0DE023A", "887E01FA 00000000"];
    allrules_text = [
      "20D44F54 00000024",
      "4A000000 8022194C",
      "6000000F 00000000",
      "10000006 00000007",
      "5A010000 00000014",
      "62000000 00000000",
      "4A000000 8021B10C",
      "6000000F 00000000",
      "10000000 0000000F",
      "16000002 00000005",
      "0F000000 01000000",
      "5A010000 00000007",
      "62000000 00000000",
      "E2000001 00000000",
      "C201EA54 00000004",
      "2C040001 40820010",
      "2C080004 40820008",
      "38630001 7C034800",
      "60000000 00000000"
    ];
  }
  if (GameVersion == 2) { // PAL
    fourVeh_text = ["282BD05C FF000001", "002BD205 000000FF", "E2000001 00000000"];
    rev_text = ["002C094A 00000001", "C2085768 00000005", "2C1D000A 4082001C", "A0DE023A 38C60001", "2C060003 41800008", "38C00003 B0DE023A", "887E01FA 00000000"];
    allrules_text = [
      "20D796D4 00000024",
      "4A000000 802249FC",
      "6000000F 00000000",
      "10000006 00000007",
      "5A010000 00000014",
      "62000000 00000000",
      "4A000000 8021E1AC",
      "6000000F 00000000",
      "10000000 0000000F",
      "16000002 00000005",
      "0F000000 01000000",
      "5A010000 00000007",
      "62000000 00000000",
      "E2000001 00000000",
      "C201F178 00000004",
      "2C040001 40820010",
      "2C080004 40820008",
      "38630001 7C034800",
      "60000000 00000000"
    ];  
  }

  for (let i = 0; i < fourVeh_text.length; i++) {
    if (i !== 0) fourVeh.appendChild(document.createElement("br"));
    fourVeh.appendChild(document.createTextNode(fourVeh_text[i]));
  }
  for (let i = 0; i < rev_text.length; i++) {
    if (i !== 0) rev.appendChild(document.createElement("br"));
    rev.appendChild(document.createTextNode(rev_text[i]));
  }
  for (let i = 0; i < allrules_text.length; i++) {
    if (i !== 0) rules.appendChild(document.createElement("br"));
    rules.appendChild(document.createTextNode(allrules_text[i]));
  }

  clearFilePreview();
}

/* ------------- For File preview and Download ---------------- */

function recalculateFileContents() {
  // setup
  let spawnOffsetStart = []; // only used in assert statements to ensure calculations are correct
  let fileSize = 4 + (AllSpawnData.length * 2 * 4);
  for (let i = 0; i < AllSpawnData.length; i++) {
    spawnOffsetStart.push(fileSize);
    fileSize += AllSpawnData[i].byte_length * AllSpawnData[i].spawns.length;

    // enforce alignment (only really needed if someone has 5 player spawn limits)
    if (fileSize % 4 != 0)
      fileSize += 4 - (fileSize % 4);
  }
  if (fileSize % 16) {
    fileSize += 16 - (fileSize % 16);
  }

  // init variables
  fileDownloadContents = new ArrayBuffer(fileSize);
  fileDownloadSegmentColor = new Uint8Array(fileSize);
  descriptions = {};
  warnings = [];
  errors = [];
  const view = new DataView(fileDownloadContents);

  // helper function
  function fillInfo(typeID, colorID, offset, value, descTypeID, description) {
    switch (typeID) {
      case 1:
        view.setUint8(offset, value);
        break;
      case 2:
        view.setUint16(offset, value);
        break;
      case 4:
        view.setUint32(offset, value);
        break;
      case 5:
        view.setFloat32(offset, value);
        break;
    }

    const sizeFillIn = Math.min(4, typeID);
    console.assert(fileDownloadContents[offset] !== 0, "Offsets are bad");
    fileDownloadSegmentColor.fill(colorID, offset, offset+sizeFillIn);

    switch (descTypeID) {
      case 1:
        descriptions[offset] = { type: "1 Byte Integer", description };
        break;
      case 2:
        descriptions[offset] = { type: "2 byte Padding", description };
        break;
      case 3:
        descriptions[offset] = { type: "2 byte Unsigned Integer", description };
        break;
      case 4:
        descriptions[offset] = { type: "2 byte Signed Integer", description };
        break;
      case 5:
        descriptions[offset] = { type: "4 Byte Float", description };
        break;
      case 6:
        descriptions[offset] = { type: "4 byte Signed Integer", description };
        break;
      case 7:
        descriptions[offset] = { type: "4 Byte Unsigned Integer", description };
        break;
      case 8:
        descriptions[offset] = { type: "4 Byte Integer", description };
        break;
      case 9:
        descriptions[offset] = { type: "4 byte Padding", description };
        break;
    }
  }

  // check for errors / warnings
  if (AllSpawnData.length < 12) {
    errors.push(`There is ${AllSpawnData.length} total spawn types (spawn limits count as their own). This is less than 12 which the game expects. Expect strange game behavior.`);
  }
  for (let i = 0; i < AllSpawnData.length; i++) {
    const spawnData = AllSpawnData[i];
    if (spawnData.type == "Spawn Limit" && spawnData.spawns.length < 4) {
      warnings.push(`${spawnData.name}: This spawn limit accounts for up to ${spawnData.spawns.length} players which is less than 4. You better know what you're doing.`);
    }
    if (spawnData.spawns.length == 0) {
      errors.push(`${spawnData.name}: There are no spawns for this. Expect strange game behavior.`);
    }
    if (spawnData.type == "Player Spawn" && spawnData.spawns.length < 4) {
      errors.push(`${spawnData.name}: There are less than 4 spawns (${spawnData.spawns.length}). Expect strange spawns in game.`);
    }

    for (let j = 0; j < spawnData.spawns.length; j++) {
      const cur = spawnData.spawns[j];
      if (spawnData.type == "Spawn Limit" && cur.val > 127) {
        warnings.push(`${spawnData.name}: This spawn limit for a ${j+1} player game is ${cur.val}. Because its larger than 127 it may not act as you think and instead act like a spawn limit of 0.`);
      }
    }
  }

  // Amount of spawns
  fillInfo(4, 0, 0, AllSpawnData.length, 8, "Total number of spawns (always 0xC in vanilla game; game never reads this value)");

  // Vanilla 12 Spawns
  let curOffset = 4 + (AllSpawnData.length * 2 * 4);
  for (let i = 0; i < Math.min(12, AllSpawnData.length); i++) {
    fillInfo(4, i+1, (4 + (4 * i)), curOffset, 7, `Offset to start of spawn type: ${AllSpawnData[i].name}`);
    fillInfo(4, i+1, ((4 + (12 * 4)) + (4 * i)), AllSpawnData[i].spawns.length, 8, `Number of spawns for: ${AllSpawnData[i].name}`);

    curOffset += AllSpawnData[i].byte_length * AllSpawnData[i].spawns.length;
    // enforce alignment
    if (curOffset % 4 != 0)
      curOffset += 4 - (curOffset % 4);
  }
  // Custom Spawn Types
  let writeToIndexStart = 4 + (12 * 2 * 4);
  for (let i = 12; i < AllSpawnData.length; i++) {
    fillInfo(4, i+1, writeToIndexStart, curOffset, 7, `Offset to start of spawn type: ${AllSpawnData[i].name}`);
    fillInfo(4, i+1, writeToIndexStart+4, AllSpawnData[i].spawns.length, 8, `Number of spawns for: ${AllSpawnData[i].name}`);

    curOffset += AllSpawnData[i].byte_length * AllSpawnData[i].spawns.length;
    writeToIndexStart += 8;
    //enforce alignment
    if (curOffset % 4 != 0)
      curOffset += 4 - (curOffset % 4);
  }

  // Loop through all spawn types
  let writeToIndex = 4 + (AllSpawnData.length * 2 * 4);
  for (let i = 0; i < AllSpawnData.length; i++) {
    console.assert(writeToIndex == spawnOffsetStart[i], `The expected (${writeToIndex}) and actual (${spawnOffsetStart[i]}) offset value for spawn '${AllSpawnData.name}' is different.`)
    for (let j = 0; j < AllSpawnData[i].spawns.length; j++) {
      const cur = AllSpawnData[i].spawns[j];

      if (AllSpawnData[i].type != "Spawn Limit") {
        fillInfo(5, i+1, writeToIndex+0, cur.x_pos, 5, `${AllSpawnData[i].name}: ${j+1}'s X position`);
        fillInfo(5, i+1, writeToIndex+4, cur.y_pos, 5, `${AllSpawnData[i].name}: ${j+1}'s Y position`);
        fillInfo(5, i+1, writeToIndex+8, cur.z_pos, 5, `${AllSpawnData[i].name}: ${j+1}'s Z position`);
      }

      switch (AllSpawnData[i].type) {
        case "Player Spawn":
          fillInfo(2, i+1, writeToIndex+12, cur.unused_2_bytes, 2, `${AllSpawnData[i].name}: ${j+1}'s Unused 2 bytes (Read but unused)`);
          fillInfo(2, i+1, writeToIndex+14, cur.angle, 3, `${AllSpawnData[i].name}: ${j+1}'s Spawn Angle`);
          break;
        case "Vehicle Spawn":
          fillInfo(2, i+1, writeToIndex+12, cur.angle, 3, `${AllSpawnData[i].name}: ${j+1}'s Spawn Angle`);
          fillInfo(2, i+1, writeToIndex+14, cur.id, 4, `${AllSpawnData[i].name}: ${j+1}'s Vehicle(s) ID`);
          break;
        case "Weapon Spawn":
          fillInfo(4, i+1, writeToIndex+12, cur.id, 6, `${AllSpawnData[i].name}: ${j+1}'s Item ID`);
          break;
        case "Crown Spawn":
          fillInfo(4, i+1, writeToIndex+12, cur.unused_4_bytes, 9, `${AllSpawnData[i].name}: ${j+1}'s Unused 4 Bytes`);
          break;
        case "Spawn Limit":
          fillInfo(1, i+1, writeToIndex, cur.val, 1, `${AllSpawnData[i].name}: Max spawns for a ${j+1} player game`);
          break;
        case "Custom 16 bytes":
          fillInfo(1, i+1, writeToIndex+12, cur.byte_13, 1, `${AllSpawnData[i].name}: ${j+1}'s Custom 13th Byte Value`);
          fillInfo(1, i+1, writeToIndex+13, cur.byte_14, 1, `${AllSpawnData[i].name}: ${j+1}'s Custom 14th Byte Value`);
          fillInfo(1, i+1, writeToIndex+14, cur.byte_15, 1, `${AllSpawnData[i].name}: ${j+1}'s Custom 15th Byte Value`);
          fillInfo(1, i+1, writeToIndex+15, cur.byte_16, 1, `${AllSpawnData[i].name}: ${j+1}'s Custom 16th Byte Value`);
          break;
        default:
          console.error("Unknown type");
      }
      writeToIndex += AllSpawnData[i].byte_length;
    }
    // enforce alignment
    if (writeToIndex % 4 != 0)
      writeToIndex += 4 - (writeToIndex % 4);
  }

  updateWarningAndErrorText();
  clearFilePreview();
}
function updateWarningAndErrorText() {
  // setup
  const warn = document.getElementById("WarningsText");
  const error = document.getElementById("ErrorText");
  const frag_warn = document.createDocumentFragment();
  const frag_error = document.createDocumentFragment();

  // add text
  frag_warn.appendChild(document.createElement("br"));
  frag_warn.appendChild(document.createTextNode("Be warned of large file sizes! It might causes problems if it exceeds the file's normal length and Gecko Codes can only support so many lines at once!!!"));
  for (let i = 0; i < warnings.length; i++) {
    frag_warn.appendChild(document.createElement("br"));
    frag_warn.appendChild(document.createTextNode(warnings[i]));
  }
  for (let i = 0; i < errors.length; i++) {
    frag_error.appendChild(document.createElement("br"));
    frag_error.appendChild(document.createTextNode(errors[i]));
  }

  // remove first <br> tag if present
  if (frag_warn.firstChild)
    frag_warn.removeChild(frag_warn.firstChild);
  if (frag_error.firstChild)
    frag_error.removeChild(frag_error.firstChild);

  // show on screen
  warn.replaceChildren(frag_warn);
  error.replaceChildren(frag_error);
}

function pTagColor(text, bgColorIndex = 0) {
  const highlightColors = ["01", "05", "09", "13", "17", "02", "06", "10", "14", "18", "03", "07", "11", "15", "04", "08", "12", "16"];

  let pTag = document.createElement("p");
  pTag.innerText = text;
  if (bgColorIndex != 0)
    pTag.style.backgroundColor = "var(--highlightColor-" + (highlightColors[(bgColorIndex-1) % highlightColors.length]) + ")";
  return pTag;
}
function clearFilePreview() {
  document.getElementById("FilePreviewGrid").replaceChildren();
  document.getElementById("OffsetDescriptionGrid").replaceChildren();
}
function updateFilePreview() {
  let startingAddress;
  if (GameVersion == 0) { startingAddress = 0x802A50C0; } // USA
  if (GameVersion == 1) { startingAddress = 0x802A9700; } // Japan
  if (GameVersion == 2) { startingAddress = 0x802BF480; } // PAL

  // ---------------------------- File Contents Preview ----------------------- */
  const gridElement = document.getElementById("FilePreviewGrid");
  const gridElementFrag = document.createDocumentFragment();
  const view = new DataView(fileDownloadContents);

  const row1Contents = ["Memory Address (in game)", "Offset", ".0", ".1", ".2", ".3", ".4", ".5", ".6", ".7", ".8", ".9", ".A", ".B", ".C", ".D", ".E", ".F"];
  for (let i = 0; i < row1Contents.length; i++) {
    gridElementFrag.appendChild(pTagColor(row1Contents[i]));
  }

  for (let i = 0; i < fileDownloadContents.byteLength; i++) {
    if (i % 16 == 0) {
      gridElementFrag.appendChild(pTagColor("0x" + (startingAddress + i).toString(16).toUpperCase()));
      gridElementFrag.appendChild(pTagColor("+0x" + (i).toString(16).toUpperCase()));
    }
    gridElementFrag.appendChild(pTagColor(view.getUint8(i).toString(16).padStart(2, "0").toUpperCase(), fileDownloadSegmentColor[i]));
  }
  gridElement.replaceChildren(gridElementFrag);

  // ---------------------------- Offset Description ----------------------- */
  const offsetElement = document.getElementById("OffsetDescriptionGrid");
  const offsetElementFrag = document.createDocumentFragment();

  const staticContents = ["Memory Address (in game)", "Offset", "Variable Type", "Description"];
  for (let i = 0; i < staticContents.length; i++) {
    offsetElementFrag.appendChild(pTagColor(staticContents[i]));
  }

  for (const offset in descriptions) {
    offsetElementFrag.appendChild(pTagColor("0x" + (startingAddress + parseInt(offset)).toString(16).toUpperCase(), fileDownloadSegmentColor[offset]));
    offsetElementFrag.appendChild(pTagColor("+0x" + (parseInt(offset)).toString(16).toUpperCase(), fileDownloadSegmentColor[offset]));
    offsetElementFrag.appendChild(pTagColor(descriptions[offset].type, fileDownloadSegmentColor[offset]));
    offsetElementFrag.appendChild(pTagColor(descriptions[offset].description, fileDownloadSegmentColor[offset]));
  }
  offsetElement.replaceChildren(offsetElementFrag);
}

/* ------------ Create 3D Display (download more files) ------------ */

function initialize3DDisplay() {
  const containerAll = document.getElementById("ThreeJsDisplay");
  document.getElementById("UnloadedThreeJSButton").remove();
  document.getElementById("ThreeJSLoadingText").style.display = "";

  // check for when ThreeJS loads
  window.addEventListener('threejs-module-ready', () => {
    const externalScript = document.createElement("script");
    externalScript.src = "./render.js";
    containerAll.appendChild(externalScript);

    document.getElementById("ThreeJsDisplay").ondragover = function (event) { event.preventDefault(); };
    document.getElementById("ThreeJsDisplay").ondrop = function (event) {
      event.preventDefault();
      mapDraggedIn(event);
    };
  }, { once: true });

  // Load ThreeJS
  const moduleScript = document.createElement("script");
  moduleScript.type = "module";
  moduleScript.textContent = `
    import * as THREE from '../Resources/three.js/build/three.module.min.js';
    import { PointerLockControls } from '../Resources/three.js/examples/jsm/controls/PointerLockControls.js';
    window.THREE = THREE;
    window.PointerLockControls = PointerLockControls;
    window.dispatchEvent(new Event('threejs-module-ready'));
  `;
  containerAll.appendChild(moduleScript);
}

/* --------------- update filename grid ---------- */

function updateFilenameGrid() {
  if (JSON_filenames == null) return;

  // remove all elements in grid
  const grid = document.getElementById("FileNameGrid");
  grid.replaceChildren();

  // get all filenames needed and sort alphabetically
  const allNames = Object.keys(JSON_filenames);
  const filteredNames = allNames.filter(key => /^_vs_A\d\d\.bin$/.test(key) );
  const sortedNames = filteredNames.sort((a, b) => { return a.toLowerCase().localeCompare(b.toLowerCase()) });

  // Make top row of grid
  const topRowElements = ["Name", "Description"];
  for (let i = 0; i < topRowElements.length; i++) {
    grid.appendChild(makePTagOfText(topRowElements[i]));
  }

  // make All other rows
  for (let i = 0; i < sortedNames.length; i++) {
    const relevant = JSON_filenames[sortedNames[i]];

    // check if in this version
    let ext = "USA";
    if (GameVersion == 1) ext = "Japan";
    if (GameVersion == 2) ext = "PAL";
    if (!relevant["Isfile_"+ext]) continue;

    // add to grid if in this game version
    grid.appendChild(makePTagOfText(sortedNames[i]));
    if (relevant["IsSameAllVersions"]) {
      grid.appendChild(makePTagOfText(relevant["Description"]));
    } else {
      if (GameVersion == 0) grid.appendChild(makePTagOfText(relevant["Description_USA"]));
      if (GameVersion == 1) grid.appendChild(makePTagOfText(relevant["Description_Japan"]));
      if (GameVersion == 2) grid.appendChild(makePTagOfText(relevant["Description_PAL"]));
    }
  }
}

/* -------------- Handle loading js file (advanced mode only, input isn't checked to be valid) ----------- */

function AdvConLoad() {
  alert("The file is assumed to be correct on load. So no security or sanity checks are done.")
  document.getElementById("JSONLoadFile").click();
}
function LoadJSONFile(file) {
  if (file == undefined) { return; }

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      AllSpawnData = JSON.parse(e.target.result);
      DisplayAllSpawnDataFromScratch();
      wasFileChanged = false;
    } catch (err) {
      alert(`Invalid JSON: ${err}`);
    }
  };
  reader.readAsText(file);
}

/* ------------ Run on startup ------------ */

// wait for full html load
window.addEventListener("load", function() {
  initializeSpawnData();
  DisplayAllSpawnDataFromScratch();
  updateGeckoCodes();
  updateFileNum(0);
  wasFileChanged = false;

  fetch('../Documentation/Filenames.json')
  .then(response => response.json())
  .then(data => {
    JSON_filenames = data;
    updateFilenameGrid();
  })
  .catch(error => {
    alert(`Failed to load file for filenames. Filenames and what they are will not be presented to you. I recommend a page refresh to fix it. Error: ${error}`);
  });
});
window.addEventListener("beforeunload", (event) => {
  if (wasFileChanged) {
    event.preventDefault();
    event.returnValue = "";
  }
});