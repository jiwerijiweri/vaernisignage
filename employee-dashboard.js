// Enhanced Employee Dashboard with Reliable Order Display
import { db, auth } from './firebaseconfig.js';
import {
  collection,
  query,
  where,
  onSnapshot,
  updateDoc,
  doc,
  Timestamp,
  getDoc,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// ========== AUTHENTICATION AND INITIALIZATION ==========
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    console.error("No user logged in. Redirecting to login.");
    window.location.href = "login.html";
    return;
  }

  try {
    const userDoc = await getDoc(doc(db, "users", user.uid));
    if (!userDoc.exists()) {
      console.error("User document not found.");
      showAlert("Employee data not found. Please contact administrator.", "error");
      return;
    }
    
    const userData = userDoc.data();
    const role = userData.role;
    const employeeId = user.uid;
    const employeeName = `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || "Employee";
    const employeeType = userData.employeeRole || userData.employeeType || "Employee";
    
    // Allow both Employee and Admin roles
    if (role !== "Employee" && role !== "Admin") {
      console.error("Access denied. Employee or Admin role required.");
      window.location.href = "login.html";
      return;
    }

    console.log("=== EMPLOYEE DASHBOARD LOADED ===");
    console.log("Employee ID:", employeeId);
    console.log("Employee Name:", employeeName);
    console.log("Employee Type:", employeeType);
    console.log("Employee Role:", role);
    console.log("Email:", user.email);
    
    // Store employee info globally
    window.currentEmployee = {
      id: employeeId,
      name: employeeName,
      type: employeeType,
      role: role,
      email: user.email
    };
    
    // Set dashboard title - ALWAYS show "Production Dashboard"
    updateDashboardTitle();
    
    // Load orders
    loadEmployeeOrders(employeeId);
    
    // Load inventory
    loadInventory();
    
    // Set up auto-refresh
    setupAutoRefresh(employeeId);
    
  } catch (error) {
    console.error("Error in employee dashboard:", error);
    showAlert("Failed to load dashboard: " + error.message, "error");
  }
});

// ========== ORDER LOADING ==========
function loadEmployeeOrders(employeeId) {
  const tableBody = document.getElementById("pending-orders");
  if (!tableBody) {
    console.error("Order table not found");
    return;
  }

  console.log("Loading orders for employee:", employeeId);
  
  // UPDATED QUERY: Include 'in progress' status and all relevant statuses
  const ordersQuery = query(
    collection(db, "orders"),
    where("assignedTo", "==", employeeId),
    where("status", "in", [
      "assigned", 
      "confirmed", 
      "in progress",      // NEW: Add in progress
      "in_production", 
      "ready_for_installation", 
      "completed"
    ]),
    orderBy("assignedAt", "desc")
  );

  console.log("Setting up real-time listener for employee orders...");
  
  // Set up real-time listener
  onSnapshot(ordersQuery, (snapshot) => {
    console.log("Orders snapshot received:", snapshot.size, "orders");
    
    tableBody.innerHTML = "";

    if (snapshot.empty) {
      showEmptyOrdersState(tableBody, "No orders assigned to you. Orders assigned by admin will appear here.");
      return;
    }

    let index = 0;
    snapshot.forEach((docSnap) => {
      const order = docSnap.data();
      const orderId = docSnap.id;
      
      console.log("Displaying order:", orderId, "Status:", order.status);
      
      createEmployeeOrderRow(order, orderId, index, tableBody);
      index++;
    });

    attachOrderEventListeners(employeeId);
    
  }, (error) => {
    console.error("Error fetching orders:", error);
    
    // Fallback query for broader statuses
    loadOrdersFallback(employeeId, tableBody);
  });
}

function createEmployeeOrderRow(order, orderId, index, tableBody) {
  const row = document.createElement("tr");
  row.className = "slide-in assigned-row";
  row.style.animationDelay = `${index * 0.05}s`;
  
  // Add completed class for styling
  if (order.status === 'completed') {
    row.classList.add('completed-order');
    row.style.opacity = '0.9';
    row.style.background = 'linear-gradient(90deg, rgba(40, 167, 69, 0.08) 0%, rgba(255,255,255,1) 100%)';
  }
  
  // Get current status for display
  const displayStatus = getDisplayStatus(order.status);
  
  // Format due date as MM/DD/YYYY
  let formattedDueDate = "No deadline";
  let urgencyClass = "";
  
  if (order.deadline) {
    const dueDate = new Date(order.deadline);
    formattedDueDate = `${(dueDate.getMonth() + 1).toString().padStart(2, '0')}/${dueDate.getDate().toString().padStart(2, '0')}/${dueDate.getFullYear()}`;
    
    // Calculate urgency
    const today = new Date();
    const daysUntilDeadline = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
    
    if (daysUntilDeadline <= 1) {
      urgencyClass = "urgent";
      row.style.borderLeft = "4px solid #dc3545";
    } else if (daysUntilDeadline <= 3) {
      urgencyClass = "warning";
      row.style.borderLeft = "4px solid #ffc107";
    }
  }
  
  // Get appropriate action buttons based on status
  const actionButtons = getActionButtonsByStatus(order, orderId);
  
  // 4-column layout as requested
  row.innerHTML = `
    <!-- Column 1: Project Type -->
    <td>
      <div style="margin-bottom: 5px;">
        <strong>${order.signageType || order.projectType || "Custom Signage"}</strong>
      </div>
      <div style="color: #666; font-size: 13px;">
        ${order.material || "Panaflex"}
      </div>
      <div style="color: #999; font-size: 11px; margin-top: 3px;">
        ${order.orderId ? `ID: ${order.orderId.substring(0, 8)}` : ''}
      </div>
      ${order.assignmentNotes ? `
      <div style="color: #856404; font-style: italic; font-size: 12px; margin-top: 5px;">
        ${order.assignmentNotes.substring(0, 40)}${order.assignmentNotes.length > 40 ? '...' : ''}
      </div>
      ` : ''}
    </td>
    
    <!-- Column 2: Status -->
    <td>
      <span class="status-badge ${getStatusClassForEmployee(order.status)}" style="
        ${order.status === 'completed' ? 'background: linear-gradient(135deg, #28a745, #1e7e34); color: white;' : ''}
        ${order.status === 'in_production' ? 'background: linear-gradient(135deg, #17a2b8, #138496); color: white;' : ''}
      ">
        ${displayStatus}
      </span>
      ${order.status === 'completed' ? `
        <br>
        <small style="color: #28a745; font-size: 11px;">
          ✅ Completed
        </small>
      ` : ''}
    </td>
    
    <!-- Column 3: Due Date -->
    <td>
      <div class="due-date ${urgencyClass}" style="font-weight: 500;">
        ${formattedDueDate}
        ${urgencyClass === "urgent" ? '<br><small style="color: #dc3545; font-weight: bold;">⚠️ Due today!</small>' : ''}
        ${urgencyClass === "warning" ? '<br><small style="color: #ffc107; font-weight: bold;">⚠️ Due soon</small>' : ''}
      </div>
    </td>
    
    <!-- Column 4: Actions -->
    <td>
      <div class="action-buttons">
        ${actionButtons}
      </div>
    </td>
  `;
  
  tableBody.appendChild(row);
}

function getDisplayStatus(status) {
  const statusMap = {
    'pending_admin_review': 'Pending Approval',
    'pending_admin': 'Pending Review',
    'accepted. waiting to be produced': 'Accepted - Waiting',
    'in progress': 'In Progress',  // UPDATED
    'confirmed': 'Confirmed',
    'assigned': 'Assigned',
    'in_production': 'In Production',
    'ready_for_installation': 'Ready for Install',
    'completed': 'Completed',
    'rejected': 'Rejected'
  };
  
  return statusMap[status] || status;
}

function getStatusClassForEmployee(status) {
  const statusLower = (status || '').toLowerCase();
  
  if (statusLower.includes('accepted') && statusLower.includes('waiting')) {
    return "accepted-waiting";
  }
  
  switch(statusLower) {
    case 'pending_admin_review':
    case 'pending_admin':
      return "pending";
    case 'accepted. waiting to be produced':
      return "accepted-waiting";
    case 'in progress':
    case 'confirmed':
    case 'assigned':
      return "in-progress";
    case 'in_production':
      return "in-production";
    case 'ready_for_installation':
      return "ready-install";
    case 'completed':
      return "completed";
    case 'rejected':
      return "rejected";
    default:
      return "pending";
  }
}

function getActionButtonsByStatus(order, orderId) {
  const status = order.status;
  let buttons = '';
  
  // View button - always available
  buttons += `
    <button type="button" class="action-btn view" data-id="${orderId}" title="View Details">
      👁 View
    </button>
  `;
  
  // For completed orders, ONLY show the View button
  if (status === 'completed') {
    return buttons;
  }
  
  // Status-specific buttons for other statuses
  if (status === 'assigned' || status === 'confirmed' || status === 'accepted. waiting to be produced') {
    buttons += `
      <button type="button" class="action-btn start" data-id="${orderId}" title="Start Production">
        🏭 Start
      </button>
    `;
  }
  
  if (status === 'in progress') {
    buttons += `
      <button type="button" class="action-btn in-progress" data-id="${orderId}" title="Continue Production">
        ⚙️ Continue
      </button>
      <button type="button" class="action-btn complete" data-id="${orderId}" title="Mark as Complete Production">
        ✅ Finish
      </button>
    `;
  }
  
  if (status === 'in_production') {
    buttons += `
      <button type="button" class="action-btn complete" data-id="${orderId}" title="Mark as Ready for Installation">
        🏗️ Complete Prod
      </button>
    `;
  }
  
  if (status === 'ready_for_installation') {
    buttons += `
      <button type="button" class="action-btn install-complete" data-id="${orderId}" title="Mark as Installed">
        🏠 Install
      </button>
    `;
  }
  
  return buttons;
}

// ========== FALLBACK ORDER LOADING ==========
function loadOrdersFallback(employeeId, tableBody) {
  console.log("Using fallback order loading method");
  
  // Broader fallback query
  const fallbackQuery = query(
    collection(db, "orders"),
    where("assignedTo", "==", employeeId),
    orderBy("assignedAt", "desc")
  );
  
  onSnapshot(fallbackQuery, (snapshot) => {
    tableBody.innerHTML = "";
    
    if (snapshot.empty) {
      showEmptyOrdersState(tableBody, "No orders assigned to you yet.");
      return;
    }
    
    console.log("Fallback found:", snapshot.size, "orders");
    
    const orders = [];
    snapshot.forEach((doc) => {
      const order = doc.data();
      // Exclude rejected and pending orders for employee view
      if (order.status !== 'rejected' && 
          order.status !== 'pending_admin' && 
          order.status !== 'pending_admin_review') {
        orders.push({
          id: doc.id,
          data: order
        });
      }
    });
    
    if (orders.length === 0) {
      showEmptyOrdersState(tableBody, "No active orders assigned to you.");
      return;
    }
    
    // Sort by assigned date (already done by query)
    orders.forEach((orderItem, index) => {
      createEmployeeOrderRow(orderItem.data, orderItem.id, index, tableBody);
    });
    
    attachOrderEventListeners(employeeId);
    
  }, (error) => {
    console.error("Error in fallback query:", error);
    showOrdersErrorState(tableBody, error);
  });
}

// ========== EVENT LISTENERS ==========
function attachOrderEventListeners(employeeId) {
  // Remove existing listeners first
  document.querySelectorAll(".action-btn").forEach(btn => {
    btn.replaceWith(btn.cloneNode(true));
  });
  
  // View buttons - always attach
  document.querySelectorAll(".action-btn.view").forEach(button => {
    button.addEventListener("click", async (e) => {
      e.preventDefault();
      const orderId = button.getAttribute("data-id");
      await viewOrderDetails(orderId);
    });
  });
  
  // Only attach action listeners for non-completed orders
  document.querySelectorAll(".action-btn.start").forEach(button => {
    button.addEventListener("click", async (e) => {
      e.preventDefault();
      const orderId = button.getAttribute("data-id");
      await startProduction(orderId, employeeId);
    });
  });
  
  document.querySelectorAll(".action-btn.in-progress").forEach(button => {
    button.addEventListener("click", async (e) => {
      e.preventDefault();
      const orderId = button.getAttribute("data-id");
      await continueProduction(orderId, employeeId);
    });
  });
  
  document.querySelectorAll(".action-btn.complete").forEach(button => {
    button.addEventListener("click", async (e) => {
      e.preventDefault();
      const orderId = button.getAttribute("data-id");
      
      // Determine which type of completion based on current status
      const orderRow = button.closest('tr');
      const statusText = orderRow.querySelector('.status-badge').textContent.toLowerCase();
      
      if (statusText.includes('in progress')) {
        await completeProduction(orderId, employeeId);
      } else if (statusText.includes('production')) {
        await markReadyForInstallation(orderId, employeeId);
      }
    });
  });
  
  document.querySelectorAll(".action-btn.install-complete").forEach(button => {
    button.addEventListener("click", async (e) => {
      e.preventDefault();
      const orderId = button.getAttribute("data-id");
      await completeInstallation(orderId, employeeId);
    });
  });
}

// ========== ORDER ACTIONS ==========
async function startProduction(orderId, employeeId) {
  if (confirm("Start production on this order?")) {
    try {
      const employeeName = window.currentEmployee?.name || "Employee";
      
      await updateDoc(doc(db, "orders", orderId), {
        status: "in progress",
        productionStartedAt: Timestamp.now(),
        productionStartedBy: employeeId,
        productionStartedByName: employeeName,
        updatedAt: Timestamp.now(),
        stage: "in_production"
      });
      
      showAlert("Production started! Order is now in progress.", "success");
      
    } catch (error) {
      console.error("Error starting production:", error);
      showAlert("Failed to start production: " + error.message, "error");
    }
  }
}

async function continueProduction(orderId, employeeId) {
  if (confirm("Continue working on this order?")) {
    try {
      const employeeName = window.currentEmployee?.name || "Employee";
      
      await updateDoc(doc(db, "orders", orderId), {
        status: "in_production",
        updatedAt: Timestamp.now(),
        stage: "in_production"
      });
      
      showAlert("Production status updated!", "success");
      
    } catch (error) {
      console.error("Error updating production:", error);
      showAlert("Failed to update production: " + error.message, "error");
    }
  }
}

async function completeProduction(orderId, employeeId) {
  if (confirm("Mark this production as completed and ready for installation?")) {
    try {
      const employeeName = window.currentEmployee?.name || "Employee";
      
      await updateDoc(doc(db, "orders", orderId), {
        status: "in_production",
        productionCompletedAt: Timestamp.now(),
        productionCompletedBy: employeeId,
        productionCompletedByName: employeeName,
        updatedAt: Timestamp.now(),
        stage: "in_production"
      });
      
      showAlert("Production completed! Order is now in production.", "success");
      
    } catch (error) {
      console.error("Error completing production:", error);
      showAlert("Failed to complete production: " + error.message, "error");
    }
  }
}

async function markReadyForInstallation(orderId, employeeId) {
  if (confirm("Mark this order as ready for installation?")) {
    try {
      const employeeName = window.currentEmployee?.name || "Employee";
      
      await updateDoc(doc(db, "orders", orderId), {
        status: "ready_for_installation",
        readyForInstallationAt: Timestamp.now(),
        readyForInstallationBy: employeeId,
        readyForInstallationByName: employeeName,
        updatedAt: Timestamp.now(),
        stage: "ready_for_installation"
      });
      
      showAlert("Order marked as ready for installation!", "success");
      
    } catch (error) {
      console.error("Error marking ready for installation:", error);
      showAlert("Failed to update order: " + error.message, "error");
    }
  }
}

async function completeInstallation(orderId, employeeId) {
  if (confirm("Mark this installation as completed?")) {
    try {
      const employeeName = window.currentEmployee?.name || "Employee";
      
      await updateDoc(doc(db, "orders", orderId), {
        status: "completed",
        installationCompletedAt: Timestamp.now(),
        installationCompletedBy: employeeId,
        installationCompletedByName: employeeName,
        completedAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        stage: "completed"
      });
      
      showAlert("Installation completed! Order marked as complete.", "success");
      
    } catch (error) {
      console.error("Error completing installation:", error);
      showAlert("Failed to complete installation: " + error.message, "error");
    }
  }
}

// ========== VIEW ORDER DETAILS ==========
async function viewOrderDetails(orderId) {
  try {
    const docRef = doc(db, "orders", orderId);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      const order = docSnap.data();
      showOrderDetailsModal(orderId, order);
    }
  } catch (error) {
    console.error("Error fetching order details:", error);
    showAlert("Could not load order details: " + error.message, "error");
  }
}

function showOrderDetailsModal(orderId, order) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay fade-in';
  modal.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0,0,0,0.5);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 1000;
  `;
  
  const formatDate = (timestamp) => {
    if (!timestamp) return "N/A";
    return new Date(timestamp.toDate()).toLocaleString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  // Get current employee
  const currentEmployee = window.currentEmployee || { id: '', name: 'Employee' };
  const isAssignedToMe = order.assignedTo === currentEmployee.id;
  
  modal.innerHTML = `
    <div class="modal-content slide-in" style="
      background: white;
      padding: 30px;
      border-radius: 10px;
      max-width: 800px;
      max-height: 80vh;
      overflow-y: auto;
      box-shadow: 0 10px 40px rgba(0,0,0,0.2);
    ">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 25px;">
        <h2 style="margin: 0; color: #333;">Order Details</h2>
        <button class="modal-close" style="
          background: none;
          border: none;
          font-size: 28px;
          cursor: pointer;
          color: #666;
          padding: 0;
          width: 30px;
          height: 30px;
          display: flex;
          align-items: center;
          justify-content: center;
        ">×</button>
      </div>
      
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 25px;">
        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px;">
          <h4 style="margin-top: 0; color: #555; border-bottom: 2px solid #dee2e6; padding-bottom: 10px;">Customer Information</h4>
          <p><strong>Name:</strong> ${order.customerName || 'Guest'}</p>
          <p><strong>Email:</strong> ${order.customerEmail || 'N/A'}</p>
          <p><strong>Phone:</strong> ${order.customerPhone || 'N/A'}</p>
          <p><strong>Address:</strong> ${order.customerAddress || 'N/A'}</p>
        </div>
        
        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px;">
          <h4 style="margin-top: 0; color: #555; border-bottom: 2px solid #dee2e6; padding-bottom: 10px;">Order Information</h4>
          <p><strong>Order ID:</strong> ${order.orderId || orderId.substring(0, 8)}</p>
          <p><strong>Type:</strong> ${order.signageType || order.projectType || 'Panaflex Signage'}</p>
          <p><strong>Material:</strong> ${order.material || 'Panaflex'}</p>
          <p><strong>Status:</strong> <span class="status-badge ${getStatusClassForEmployee(order.status)}" style="font-size: 12px; ${order.status === 'completed' ? 'background: linear-gradient(135deg, #28a745, #1e7e34); color: white;' : ''}">${getDisplayStatus(order.status)}</span></p>
          <p><strong>Assigned To:</strong> ${order.assignedToName || 'Not assigned'}</p>
        </div>
      </div>
      
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 25px;">
        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px;">
          <h4 style="margin-top: 0; color: #555; border-bottom: 2px solid #dee2e6; padding-bottom: 10px;">Production Details</h4>
          <p><strong>Quantity:</strong> ${order.quantity || 1} ${order.unit || 'pcs'}</p>
          ${order.dimensions ? `
            <p><strong>Dimensions:</strong> ${order.dimensions.width || 0}ft × ${order.dimensions.height || 0}ft</p>
            <p><strong>Area:</strong> ${order.dimensions.area || 0} sq.ft</p>
          ` : ''}
          ${order.shapeType ? `<p><strong>Shape:</strong> ${order.shapeType}</p>` : ''}
          ${order.assignedAt ? `<p><strong>Assigned On:</strong> ${formatDate(order.assignedAt)}</p>` : ''}
        </div>
        
        <div style="background: #f8f9fa; padding: 20px; border-radius: 8px;">
          <h4 style="margin-top: 0; color: #555; border-bottom: 2px solid #dee2e6; padding-bottom: 10px;">Timeline</h4>
          ${order.createdAt ? `<p><strong>Created:</strong> ${formatDate(order.createdAt)}</p>` : ''}
          ${order.acceptedAt ? `<p><strong>Accepted:</strong> ${formatDate(order.acceptedAt)}</p>` : ''}
          ${order.productionStartedAt ? `<p><strong>Production Started:</strong> ${formatDate(order.productionStartedAt)}</p>` : ''}
          ${order.productionCompletedAt ? `<p><strong>Production Completed:</strong> ${formatDate(order.productionCompletedAt)}</p>` : ''}
          ${order.completedAt ? `<p><strong>Completed:</strong> ${formatDate(order.completedAt)}</p>` : ''}
          ${order.deadline ? `<p><strong>Deadline:</strong> ${new Date(order.deadline).toLocaleDateString('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>` : ''}
        </div>
      </div>
      
      ${order.assignmentNotes ? `
      <div style="background: #fff3cd; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
        <h4 style="margin-top: 0; color: #856404;">Admin Notes</h4>
        <p style="margin: 0; white-space: pre-line; font-style: italic;">${order.assignmentNotes}</p>
      </div>
      ` : ''}
      
      <div style="display: flex; gap: 10px; justify-content: flex-end; margin-top: 25px; padding-top: 20px; border-top: 1px solid #e9ecef;">
        <button id="close-modal" style="
          background: #6c757d;
          color: white;
          border: none;
          padding: 10px 25px;
          border-radius: 5px;
          cursor: pointer;
          font-size: 15px;
          transition: background 0.3s;
        ">Close</button>
        
        ${isAssignedToMe && (order.status === 'assigned' || order.status === 'confirmed' || order.status === 'accepted. waiting to be produced') ? `
        <button id="start-from-modal" style="
          background: #17a2b8;
          color: white;
          border: none;
          padding: 10px 25px;
          border-radius: 5px;
          cursor: pointer;
          font-size: 15px;
          transition: background 0.3s;
        ">Start Production</button>
        ` : ''}
        
        ${isAssignedToMe && order.status === 'in progress' ? `
        <button id="continue-from-modal" style="
          background: #20c997;
          color: white;
          border: none;
          padding: 10px 25px;
          border-radius: 5px;
          cursor: pointer;
          font-size: 15px;
          transition: background 0.3s;
        ">Continue Production</button>
        <button id="complete-prod-from-modal" style="
          background: #28a745;
          color: white;
          border: none;
          padding: 10px 25px;
          border-radius: 5px;
          cursor: pointer;
          font-size: 15px;
          transition: background 0.3s;
        ">Complete Production</button>
        ` : ''}
        
        ${isAssignedToMe && order.status === 'in_production' ? `
        <button id="ready-install-from-modal" style="
          background: #ffc107;
          color: #212529;
          border: none;
          padding: 10px 25px;
          border-radius: 5px;
          cursor: pointer;
          font-size: 15px;
          transition: background 0.3s;
        ">Mark Ready for Install</button>
        ` : ''}
        
        ${isAssignedToMe && order.status === 'ready_for_installation' && order.status !== 'completed' ? `
        <button id="install-from-modal" style="
          background: #20c997;
          color: white;
          border: none;
          padding: 10px 25px;
          border-radius: 5px;
          cursor: pointer;
          font-size: 15px;
          transition: background 0.3s;
        ">Mark as Installed</button>
        ` : ''}
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  
  // Close modal handlers
  const closeModal = () => {
    modal.style.animation = 'fadeOut 0.3s ease';
    setTimeout(() => modal.remove(), 300);
  };
  
  modal.querySelector('.modal-close').addEventListener('click', closeModal);
  modal.querySelector('#close-modal').addEventListener('click', closeModal);
  
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  
  // Action buttons in modal
  const startBtn = modal.querySelector('#start-from-modal');
  if (startBtn) {
    startBtn.addEventListener('click', async () => {
      closeModal();
      await startProduction(orderId, window.currentEmployee.id);
    });
  }
  
  const continueBtn = modal.querySelector('#continue-from-modal');
  if (continueBtn) {
    continueBtn.addEventListener('click', async () => {
      closeModal();
      await continueProduction(orderId, window.currentEmployee.id);
    });
  }
  
  const completeProdBtn = modal.querySelector('#complete-prod-from-modal');
  if (completeProdBtn) {
    completeProdBtn.addEventListener('click', async () => {
      closeModal();
      await completeProduction(orderId, window.currentEmployee.id);
    });
  }
  
  const readyInstallBtn = modal.querySelector('#ready-install-from-modal');
  if (readyInstallBtn) {
    readyInstallBtn.addEventListener('click', async () => {
      closeModal();
      await markReadyForInstallation(orderId, window.currentEmployee.id);
    });
  }
  
  const installBtn = modal.querySelector('#install-from-modal');
  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      closeModal();
      await completeInstallation(orderId, window.currentEmployee.id);
    });
  }
}

// ========== INVENTORY STATUS ==========
function loadInventory() {
  const inventoryTable = document.getElementById("inventory-status");
  if (!inventoryTable) return;

  onSnapshot(collection(db, "inventory"), (snapshot) => {
    inventoryTable.innerHTML = "";

    if (snapshot.empty) {
      inventoryTable.innerHTML = `
        <tr>
          <td colspan="3" style="text-align:center; padding: 40px;">
            <div style="color: #666;">
              <p>No inventory data found.</p>
              <p><small>Inventory will appear here when available.</small></p>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    let lowStockCount = 0;
    snapshot.forEach((doc, index) => {
      const item = doc.data();
      const status = item.quantity <= 5 ? "Low Stock" : "Available";
      const statusClass = item.quantity <= 5 ? "low-stock" : "available";
      
      if (item.quantity <= 5) lowStockCount++;
      
      const row = document.createElement("tr");
      row.className = "slide-in";
      row.style.animationDelay = `${index * 0.1}s`;
      
      row.innerHTML = `
        <td><strong>${item.material || "N/A"}</strong></td>
        <td>
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-weight: bold; color: ${item.quantity <= 5 ? '#dc3545' : item.quantity <= 10 ? '#ffc107' : '#28a745'}">
              ${item.quantity || 0}
            </span>
            <span style="color: #666;">${item.unit || "units"}</span>
          </div>
        </td>
        <td><span class="status-badge ${statusClass}">${status}</span></td>
      `;
      inventoryTable.appendChild(row);
    });

    // Update inventory badge if exists
    const inventoryBadge = document.querySelector(".inventory-count-badge");
    if (inventoryBadge) {
      if (lowStockCount > 0) {
        inventoryBadge.textContent = `${lowStockCount} low`;
        inventoryBadge.style.background = 'linear-gradient(135deg, #dc3545, #c82333)';
        inventoryBadge.classList.add('pulse');
      } else {
        inventoryBadge.textContent = 'All good';
        inventoryBadge.style.background = 'linear-gradient(135deg, #28a745, #1e7e34)';
        inventoryBadge.classList.remove('pulse');
      }
    }
    
  }, (error) => {
    console.error("Error fetching inventory:", error);
    inventoryTable.innerHTML = `
      <tr>
        <td colspan="3" style="text-align:center; padding: 40px; color: #dc3545;">
          <div>Error loading inventory. Please refresh the page.</div>
          <small>${error.message}</small>
        </td>
      </tr>
    `;
  });
}

// ========== UTILITY FUNCTIONS ==========
function updateDashboardTitle() {
  // Always show "Production Dashboard" regardless of employee type
  const dashboardTitle = document.querySelector(".dashboard-box h2");
  if (dashboardTitle) {
    dashboardTitle.textContent = "Production Dashboard";
    document.title = "Production Dashboard - V.A. Erni's";
  }
}

function showEmptyOrdersState(tableBody, message) {
  tableBody.innerHTML = `
    <tr>
      <td colspan="4" style="text-align:center; padding: 60px 20px;">
        <div style="color: #666;">
          <div style="font-size: 50px; margin-bottom: 20px; color: #ccc;">📭</div>
          <h4 style="color: #666; margin-bottom: 10px;">No Orders Assigned</h4>
          <p style="color: #888;">${message}</p>
          <div style="margin-top: 20px; padding: 15px; background: #f8f9fa; border-radius: 8px; text-align: left;">
            <p style="margin: 0 0 10px 0; color: #555; font-weight: bold;">📋 How to get orders:</p>
            <ol style="margin: 0; padding-left: 20px; color: #666;">
              <li>Admin must assign orders to you from Admin Dashboard</li>
              <li>Orders will automatically appear here when assigned</li>
              <li>Refresh page if you just got assigned an order</li>
              <li>Contact admin if you believe orders should be showing</li>
            </ol>
          </div>
        </div>
      </td>
    </tr>
  `;
}

function showOrdersErrorState(tableBody, error) {
  tableBody.innerHTML = `
    <tr>
      <td colspan="4" style="text-align:center; padding: 40px 20px; color: #dc3545;">
        <div class="empty-state">
          <div style="font-size: 50px; margin-bottom: 20px;">⚠️</div>
          <h4 style="margin-bottom: 10px;">Error Loading Orders</h4>
          <p>${error.message}</p>
          <p style="color: #666; font-size: 14px; margin-top: 10px;">Please check your connection and refresh the page.</p>
        </div>
      </td>
    </tr>
  `;
}

function showAlert(message, type = "info") {
  // Remove existing alerts
  const existingAlert = document.querySelector('.custom-alert');
  if (existingAlert) {
    existingAlert.remove();
  }

  const alertDiv = document.createElement('div');
  alertDiv.className = `custom-alert alert-${type}`;
  alertDiv.innerHTML = `
    <div class="alert-content">
      <span class="alert-message">${message}</span>
      <button class="alert-close">&times;</button>
    </div>
  `;

  document.body.appendChild(alertDiv);

  setTimeout(() => {
    if (alertDiv.parentNode) {
      alertDiv.remove();
    }
  }, 5000);

  alertDiv.querySelector('.alert-close').addEventListener('click', () => {
    alertDiv.remove();
  });
}

// ========== AUTO REFRESH ==========
function setupAutoRefresh(employeeId) {
  // Auto-refresh every 30 seconds
  setInterval(() => {
    console.log("Auto-refreshing employee orders...");
    loadEmployeeOrders(employeeId);
  }, 30000);
  
  // Also refresh when page becomes visible again
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && window.currentEmployee) {
      console.log("Page became visible, refreshing orders...");
      loadEmployeeOrders(window.currentEmployee.id);
    }
  });
}

// Add CSS for employee dashboard
const style = document.createElement('style');
style.textContent = `
  /* Status Badges for Employee Dashboard */
  .status-badge.accepted-waiting {
    background: #cce5ff;
    color: #004085;
    border: 1px solid #b8daff;
  }
  
  .status-badge.in-progress {
    background: #d1ecf1;
    color: #0c5460;
    border: 1px solid #bee5eb;
  }
  
  .status-badge.in-production {
    background: #17a2b8;
    color: white;
    border: 1px solid #138496;
  }
  
  .status-badge.ready-install {
    background: #ffc107;
    color: #212529;
    border: 1px solid #e0a800;
  }
  
  .status-badge.completed {
    background: #28a745;
    color: white;
    border: 1px solid #1e7e34;
  }
  
  .due-date.urgent {
    color: #dc3545;
    font-weight: bold;
  }
  
  .due-date.warning {
    color: #ffc107;
    font-weight: bold;
  }
  
  .assigned-row {
    transition: all 0.3s ease;
  }
  
  .assigned-row:hover {
    background-color: #f8f9fa;
    transform: translateY(-2px);
    box-shadow: 0 4px 8px rgba(0,0,0,0.1);
  }
  
  .completed-order {
    opacity: 0.8;
  }
  
  /* Action Buttons */
  .action-btn {
    padding: 6px 12px;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 12px;
    font-weight: 600;
    transition: all 0.3s;
    margin: 2px;
  }
  
  .action-btn.view {
    background: #17a2b8;
    color: white;
  }
  
  .action-btn.start {
    background: #28a745;
    color: white;
  }
  
  .action-btn.in-progress {
    background: #ffc107;
    color: #212529;
  }
  
  .action-btn.complete {
    background: #20c997;
    color: white;
  }
  
  .action-btn.install-complete {
    background: #6f42c1;
    color: white;
  }
  
  .action-btn:hover {
    opacity: 0.9;
    transform: translateY(-2px);
  }
  
  /* Notifications */
  .custom-alert {
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 15px 20px;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 9999;
    animation: slideInRight 0.3s ease;
  }
  
  .alert-success {
    background: #d4edda;
    color: #155724;
    border-left: 4px solid #28a745;
  }
  
  .alert-error {
    background: #f8d7da;
    color: #721c24;
    border-left: 4px solid #dc3545;
  }
  
  .alert-info {
    background: #d1ecf1;
    color: #0c5460;
    border-left: 4px solid #17a2b8;
  }
  
  .alert-content {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 15px;
  }
  
  .alert-close {
    background: none;
    border: none;
    font-size: 20px;
    cursor: pointer;
    color: inherit;
    opacity: 0.7;
  }
  
  .alert-close:hover {
    opacity: 1;
  }
  
  @keyframes slideInRight {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
`;
document.head.appendChild(style);

// Export for debugging
window.employeeDashboard = {
  reloadOrders: () => {
    if (window.currentEmployee) {
      loadEmployeeOrders(window.currentEmployee.id);
    }
  },
  getCurrentEmployee: () => window.currentEmployee
};