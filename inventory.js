import { db } from './firebaseconfig.js';
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  onSnapshot,
  getDocs,
  query,
  where
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// Elements
const form = document.getElementById("addItemForm");
const materialSelect = document.getElementById("material");
const newMaterialInput = document.getElementById("newMaterialInput");
const stockInput = document.getElementById("stock");
const unitSelect = document.getElementById("unit");
const newUnitInput = document.getElementById("newUnitInput");
const tableBody = document.getElementById("inventoryTableBody");

// Firestore refs
const inventoryRef = collection(db, "inventory");
const materialsRef = collection(db, "materials");
const unitsRef = collection(db, "units");

/* ===============================
   SAVE TO FIREBASE (NO DUPES)
================================ */
async function saveMaterialToDB(name) {
  const q = query(materialsRef, where("name", "==", name));
  if (!(await getDocs(q)).empty) return;
  await addDoc(materialsRef, { name, createdAt: new Date() });
}

async function saveUnitToDB(name) {
  const q = query(unitsRef, where("name", "==", name));
  if (!(await getDocs(q)).empty) return;
  await addDoc(unitsRef, { name, createdAt: new Date() });
}

/* ===============================
   ADD TO DROPDOWNS (NO RESET)
================================ */
function addMaterialToDropdown(name) {
  if ([...materialSelect.options].some(o => o.value === name)) return;

  const opt = document.createElement("option");
  opt.value = name;
  opt.textContent = name;

  materialSelect.insertBefore(opt, materialSelect.querySelector('[value="other"]'));
}

function addUnitToDropdown(name) {
  if ([...unitSelect.options].some(o => o.value === name)) return;

  const opt = document.createElement("option");
  opt.value = name;
  opt.textContent = name;

  unitSelect.insertBefore(opt, unitSelect.querySelector('[value="new"]'));
}

/* ===============================
   LOAD FROM FIREBASE (ONCE)
================================ */
async function loadMaterials() {
  const snap = await getDocs(materialsRef);
  snap.forEach(d => addMaterialToDropdown(d.data().name));
}

async function loadUnits() {
  const snap = await getDocs(unitsRef);
  snap.forEach(d => addUnitToDropdown(d.data().name));
}

/* ===============================
   INITIALIZE UNIT DROPDOWN
================================ */
function initUnitDropdown() {
  unitSelect.innerHTML = `<option value="">Select Unit</option>`;

  [
    { value: "sq. ft.", text: "Square Feet" },
    { value: "pcs", text: "Pieces" },
    { value: "roll", text: "Roll" }
  ].forEach(u => {
    const opt = document.createElement("option");
    opt.value = u.value;
    opt.textContent = u.text;
    unitSelect.appendChild(opt);
  });

  const newOpt = document.createElement("option");
  newOpt.value = "new";
  newOpt.textContent = "Add New Unit";
  unitSelect.appendChild(newOpt);
}

initUnitDropdown();
loadMaterials();
loadUnits();

/* ===============================
   DROPDOWN HANDLERS
================================ */
materialSelect.addEventListener("change", () => {
  newMaterialInput.style.display =
    materialSelect.value === "other" ? "block" : "none";
  newMaterialInput.required = materialSelect.value === "other";
});

unitSelect.addEventListener("change", () => {
  newUnitInput.style.display =
    unitSelect.value === "new" ? "block" : "none";
  newUnitInput.required = unitSelect.value === "new";
});

/* ===============================
   SUBMIT FORM
================================ */
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const isNewMaterial = materialSelect.value === "other";
  const isNewUnit = unitSelect.value === "new";

  const material = isNewMaterial
    ? newMaterialInput.value.trim()
    : materialSelect.value;

  const unit = isNewUnit
    ? newUnitInput.value.trim()
    : unitSelect.value;

  const qty = parseInt(stockInput.value);

  if (!material || !unit || isNaN(qty) || qty < 0) {
    alert("Please fill in all fields correctly.");
    return;
  }

  const status = qty <= 10 ? "LOW STOCK" : "IN STOCK";

  try {
    await addDoc(inventoryRef, {
      material,
      quantity: qty,
      unit,
      status,
      lastUpdated: new Date()
    });

    if (isNewMaterial) {
      await saveMaterialToDB(material);
      addMaterialToDropdown(material);
    }

    if (isNewUnit) {
      await saveUnitToDB(unit);
      addUnitToDropdown(unit);
    }

    form.reset();
    newMaterialInput.style.display = "none";
    newUnitInput.style.display = "none";

    alert("Item added successfully!");
  } catch (err) {
    console.error(err);
    alert("Failed to add item.");
  }
});

/* ===============================
   LIVE INVENTORY TABLE
================================ */
onSnapshot(inventoryRef, (snapshot) => {
  tableBody.innerHTML = "";

  if (snapshot.empty) {
    tableBody.innerHTML = `<tr><td colspan="5" style="text-align:center;">No items found.</td></tr>`;
    return;
  }

  snapshot.forEach((docSnap) => {
    const item = docSnap.data();
    const id = docSnap.id;

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${item.material}</td>
      <td>
        <span class="qty-display">${item.quantity}</span>
        <input class="qty-input" type="number" value="${item.quantity}" min="0" style="display:none;width:80px;">
      </td>
      <td>${item.unit}</td>
      <td class="${item.status === "LOW STOCK" ? "status-low-stock" : "status-available"}">${item.status}</td>
      <td>
        <button class="edit-btn">Edit</button>
        <button class="save-btn" style="display:none;">Save</button>
        <button class="delete-btn">Delete</button>
      </td>
    `;
    tableBody.appendChild(row);

    row.querySelector(".delete-btn").onclick = async () => {
      if (confirm("Delete item?")) {
        await deleteDoc(doc(db, "inventory", id));
      }
    };

    row.querySelector(".edit-btn").onclick = () => {
      row.querySelector(".qty-display").style.display = "none";
      row.querySelector(".qty-input").style.display = "inline";
      row.querySelector(".edit-btn").style.display = "none";
      row.querySelector(".save-btn").style.display = "inline";
    };

    row.querySelector(".save-btn").onclick = async () => {
      const input = row.querySelector(".qty-input");
      const newQty = parseInt(input.value);
      if (isNaN(newQty) || newQty < 0) return alert("Invalid quantity");

      const newStatus = newQty <= 10 ? "LOW STOCK" : "IN STOCK";

      await updateDoc(doc(db, "inventory", id), {
        quantity: newQty,
        status: newStatus,
        lastUpdated: new Date()
      });
    };
  });
});