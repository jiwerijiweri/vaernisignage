// admin-dashboard.js - Updated with Filter Tabs Functionality
import { db } from './firebaseconfig.js';
import {
  collection,
  query,
  where,
  onSnapshot,
  updateDoc,
  doc,
  Timestamp,
  getDoc,
  getDocs
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ===== GLOBAL VARIABLES FOR FILTERING =====
let allOrders = []; // Store all orders for filtering
let currentFilter = 'all'; // Current active filter

// ===== INJECT ANIMATION CSS =====
function injectAnimationStyles() {
  const style = document.createElement('style');
  style.textContent = `
    /* ===== ANIMATION KEYFRAMES ===== */
    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateY(-20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
    
    @keyframes slideInRight {
      from {
        opacity: 0;
        transform: translateX(100%);
      }
      to {
        opacity: 1;
        transform: translateX(0);
      }
    }
    
    @keyframes slideOutRight {
      from {
        opacity: 1;
        transform: translateX(0);
      }
      to {
        opacity: 0;
        transform: translateX(100%);
      }
    }
    
    @keyframes fadeIn {
      from {
        opacity: 0;
      }
      to {
        opacity: 1;
      }
    }
    
    @keyframes fadeOut {
      from {
        opacity: 1;
      }
      to {
        opacity: 0;
      }
    }
    
    @keyframes pulse {
      0% {
        transform: scale(1);
        box-shadow: 0 0 0 0 rgba(208, 0, 0, 0.7);
      }
      70% {
        transform: scale(1.05);
        box-shadow: 0 0 0 10px rgba(208, 0, 0, 0);
      }
      100% {
        transform: scale(1);
        box-shadow: 0 0 0 0 rgba(208, 0, 0, 0);
      }
    }
    
    @keyframes bounce {
      0%, 20%, 50%, 80%, 100% {
        transform: translateY(0);
      }
      40% {
        transform: translateY(-10px);
      }
      60% {
        transform: translateY(-5px);
      }
    }
    
    @keyframes spin {
      0% {
        transform: rotate(0deg);
      }
      100% {
        transform: rotate(360deg);
      }
    }
    
    @keyframes shake {
      0%, 100% {
        transform: translateX(0);
      }
      10%, 30%, 50%, 70%, 90% {
        transform: translateX(-5px);
      }
      20%, 40%, 60%, 80% {
        transform: translateX(5px);
      }
    }
    
    @keyframes notificationIn {
      from {
        opacity: 0;
        transform: translateX(100%) translateY(-50%);
      }
      to {
        opacity: 1;
        transform: translateX(0) translateY(-50%);
      }
    }
    
    @keyframes notificationOut {
      from {
        opacity: 1;
        transform: translateX(0) translateY(-50%);
      }
      to {
        opacity: 0;
        transform: translateX(100%) translateY(-50%);
      }
    }
    
    @keyframes progress {
      from {
        width: 0%;
      }
      to {
        width: 100%;
      }
    }
    
    @keyframes flash {
      0%, 50%, 100% {
        opacity: 1;
      }
      25%, 75% {
        opacity: 0.5;
      }
    }
    
    @keyframes ripple {
      0% {
        transform: scale(0, 0);
        opacity: 0.5;
      }
      100% {
        transform: scale(20, 20);
        opacity: 0;
      }
    }
    
    @keyframes glow {
      from {
        box-shadow: 0 0 10px #fff, 0 0 20px #fff, 0 0 30px #d00000, 0 0 40px #d00000;
      }
      to {
        box-shadow: 0 0 20px #fff, 0 0 30px #ff3333, 0 0 40px #ff3333, 0 0 50px #ff3333;
      }
    }
    
    @keyframes typing {
      from { width: 0 }
      to { width: 100% }
    }
    
    @keyframes blink-caret {
      from, to { border-color: transparent }
      50% { border-color: #d00000; }
    }
    
    /* ===== ANIMATION CLASSES ===== */
    .slide-in {
      animation: slideIn 0.5s ease;
    }
    
    .slide-in-right {
      animation: slideInRight 0.3s ease;
    }
    
    .slide-out-right {
      animation: slideOutRight 0.3s ease;
    }
    
    .fade-in {
      animation: fadeIn 0.5s ease;
    }
    
    .fade-out {
      animation: fadeOut 0.5s ease;
    }
    
    .pulse {
      animation: pulse 2s infinite;
    }
    
    .bounce {
      animation: bounce 2s infinite;
    }
    
    .shake {
      animation: shake 0.5s ease;
    }
    
    .notification-in {
      animation: notificationIn 0.3s ease;
    }
    
    .notification-out {
      animation: notificationOut 0.3s ease;
    }
    
    .flash {
      animation: flash 1s ease;
    }
    
    .glow {
      animation: glow 2s ease-in-out infinite alternate;
    }
    
    .typing {
      overflow: hidden;
      border-right: 3px solid;
      white-space: nowrap;
      animation: typing 3.5s steps(40, end), blink-caret 0.75s step-end infinite;
    }
    
    /* ===== UTILITY CLASSES ===== */
    .hover-lift {
      transition: transform 0.3s ease, box-shadow 0.3s ease;
    }
    
    .hover-lift:hover {
      transform: translateY(-5px);
      box-shadow: 0 10px 20px rgba(0,0,0,0.1);
    }
    
    .ripple {
      position: relative;
      overflow: hidden;
    }
    
    .ripple:after {
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      width: 5px;
      height: 5px;
      background: rgba(255, 255, 255, 0.5);
      opacity: 0;
      border-radius: 100%;
      transform: scale(1, 1) translate(-50%);
      transform-origin: 50% 50%;
    }
    
    .ripple:focus:not(:active)::after {
      animation: ripple 1s ease-out;
    }
    
    /* ===== FILTER COUNTER STYLES ===== */
    .filter-counter {
      display: inline-block;
      background: #dc3545;
      color: white;
      font-size: 12px;
      font-weight: bold;
      padding: 2px 8px;
      border-radius: 10px;
      margin-left: 8px;
      min-width: 25px;
      text-align: center;
      animation: pulse 1.5s infinite;
    }
    
    .filter-tab.active .filter-counter {
      background: white;
      color: #dc3545;
      animation: none;
    }
    
    /* ===== LOADING SPINNER ===== */
    .loading {
      display: inline-block;
      width: 20px;
      height: 20px;
      border: 3px solid #f3f3f3;
      border-top: 3px solid #d00000;
      border-radius: 50%;
      animation: spin 1s linear infinite;
      margin-left: 10px;
    }
    
    /* ===== STATUS BADGES ===== */
    .status-badge {
      padding: 4px 10px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
      display: inline-block;
      text-align: center;
      min-width: 100px;
    }
    
    .status-badge.pending {
      background: #fff3cd;
      color: #856404;
      border: 1px solid #ffeaa7;
    }
    
    .status-badge.accepted\\.\\ waiting\\ to\\ be\\ produced {
      background: #cce5ff;
      color: #004085;
      border: 1px solid #b8daff;
    }
    
    .status-badge.in\\ progress {
      background: #d1ecf1;
      color: #0c5460;
      border: 1px solid #bee5eb;
    }
    
    .status-badge.confirmed {
      background: #d4edda;
      color: #155724;
      border: 1px solid #c3e6cb;
    }
    
    .status-badge.assigned {
      background: #d1ecf1;
      color: #0c5460;
      border: 1px solid #bee5eb;
    }
    
    .status-badge.in_production {
      background: #cce5ff;
      color: #004085;
      border: 1px solid #b8daff;
    }
    
    .status-badge.completed {
      background: #d4edda;
      color: #155724;
      border: 1px solid #c3e6cb;
    }
    
    .status-badge.rejected {
      background: #f8d7da;
      color: #721c24;
      border: 1px solid #f5c6cb;
    }
    
    .status-badge.available {
      background: #d4edda;
      color: #155724;
      border: 1px solid #c3e6cb;
    }
    
    .status-badge.low-stock {
      background: #f8d7da;
      color: #721c24;
      border: 1px solid #f5c6cb;
      animation: pulse 2s infinite;
    }
    
    /* ===== ACTION BUTTON STYLES ===== */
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
    
    .action-btn.accept {
      background: #28a745;
      color: white;
    }
    
    .action-btn.confirm {
      background: #28a745;
      color: white;
    }
    
    .action-btn.reject {
      background: #dc3545;
      color: white;
    }
    
    .action-btn.assign {
      background: #ffc107;
      color: #212529;
    }
    
    .action-btn.start-production {
      background: #17a2b8;
      color: white;
    }
    
    .action-btn.complete {
      background: #28a745;
      color: white;
    }
    
    .action-btn:hover {
      opacity: 0.9;
      transform: translateY(-2px);
    }
    
    /* ===== MOBILE RESPONSIVE TABLE ===== */
    @media (max-width: 768px) {
      .uniform-table td {
        padding-left: 50% !important;
        position: relative;
        text-align: left !important;
      }
      
      .uniform-table td:before {
        position: absolute;
        top: 12px;
        left: 12px;
        width: 45%;
        padding-right: 10px;
        white-space: nowrap;
        font-weight: bold;
        content: attr(data-label);
      }
      
      .action-buttons {
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      
      .action-btn {
        width: 100%;
        text-align: center;
      }
      
      .order-filter-tabs {
        overflow-x: auto;
        flex-wrap: nowrap;
        padding-bottom: 10px;
      }
      
      .filter-tab {
        white-space: nowrap;
      }
    }
  `;
  document.head.appendChild(style);
}

// ===== INITIALIZATION =====
console.log("Admin Dashboard initialized");

// Initialize dashboard components
function initializeDashboard() {
  injectAnimationStyles();
  setupFilterTabs(); // Initialize filter tabs
  loadPendingOrders();
  loadInventory();
  setupNewOrderNotifications();
  setupNotificationPermission();
}

// ===== FILTER TABS FUNCTIONALITY =====
function setupFilterTabs() {
  const filterTabs = document.querySelectorAll('.filter-tab');
  if (!filterTabs.length) return;
  
  // Set up click event for each filter tab
  filterTabs.forEach(tab => {
    tab.addEventListener('click', function() {
      // Remove active class from all tabs
      filterTabs.forEach(t => t.classList.remove('active'));
      
      // Add active class to clicked tab
      this.classList.add('active');
      
      // Get filter value
      const filter = this.getAttribute('data-filter');
      currentFilter = filter;
      
      // Apply the filter
      applyOrderFilter(filter);
      
      // Update URL for bookmarking
      updateFilterURL(filter);
      
      // Show notification for filter change
      showNotification('info', `Showing ${getFilterDisplayName(filter)} orders`);
    });
  });
  
  // Check for initial filter from URL
  const urlParams = new URLSearchParams(window.location.search);
  const initialFilter = urlParams.get('filter');
  if (initialFilter && document.querySelector(`.filter-tab[data-filter="${initialFilter}"]`)) {
    document.querySelector(`.filter-tab[data-filter="${initialFilter}"]`).click();
  }
}

function applyOrderFilter(filter) {
  const tableBody = document.getElementById("pending-orders");
  if (!tableBody || allOrders.length === 0) return;
  
  // Clear current table
  tableBody.innerHTML = '';
  
  // Filter orders based on selected filter
  const filteredOrders = allOrders.filter(order => matchesFilter(order.data, filter));
  
  if (filteredOrders.length === 0) {
    showFilteredEmptyState(tableBody, filter);
    return;
  }
  
  // Display filtered orders
  filteredOrders.forEach((orderData, index) => {
    const row = createOrderRow(orderData.id, orderData.data, index);
    tableBody.appendChild(row);
  });
  
  // Re-attach event listeners to action buttons
  attachOrderActionListeners();
  
  // Update filter counters
  updateFilterCounters();
}

function matchesFilter(order, filter) {
  if (filter === 'all') return true;
  
  const status = order.status || '';
  const isReviewSubmission = order.isReviewSubmission || false;
  
  switch(filter) {
    case 'pending':
      // Show pending_admin and pending_admin_review
      return status === 'pending_admin' || status === 'pending_admin_review';
    
    case 'review':
      // Only review submissions
      return isReviewSubmission === true;
    
    case 'completed':
      // Completed orders
      return status === 'completed';
    
    default:
      return true;
  }
}

function getFilterDisplayName(filter) {
  const displayNames = {
    'all': 'All',
    'pending': 'Pending',
    'review': 'Review Submission',
    'completed': 'Completed'
  };
  return displayNames[filter] || filter;
}

function showFilteredEmptyState(tableBody, filter) {
  tableBody.innerHTML = `
    <tr>
      <td colspan="7" style="text-align:center; padding: 60px 20px;">
        <div class="empty-state">
          <div class="empty-state-icon">📭</div>
          <h4>No ${getFilterDisplayName(filter)} Orders</h4>
          <p>There are no ${getFilterDisplayName(filter).toLowerCase()} orders at the moment.</p>
          <button onclick="document.querySelector('.filter-tab[data-filter=\"all\"]').click()" 
                  class="action-btn view" style="margin-top: 15px;">
            View All Orders
          </button>
        </div>
      </td>
    </tr>
  `;
}

function updateFilterURL(filter) {
  if (filter === 'all') {
    // Remove filter from URL
    const url = new URL(window.location);
    url.searchParams.delete('filter');
    window.history.replaceState({}, '', url);
  } else {
    // Add filter to URL
    const url = new URL(window.location);
    url.searchParams.set('filter', filter);
    window.history.replaceState({}, '', url);
  }
}

function updateFilterCounters() {
  if (allOrders.length === 0) return;
  
  const counters = {
    'pending': 0,
    'review': 0,
    'completed': 0
  };
  
  // Count orders for each filter
  allOrders.forEach(orderData => {
    const order = orderData.data;
    const status = order.status || '';
    const isReview = order.isReviewSubmission || false;
    
    if (status === 'pending_admin' || status === 'pending_admin_review') counters.pending++;
    if (isReview) counters.review++;
    if (status === 'completed') counters.completed++;
  });
  
  // Update counter badges on filter tabs
  document.querySelectorAll('.filter-tab').forEach(tab => {
    const filter = tab.getAttribute('data-filter');
    if (filter !== 'all') {
      let counterElement = tab.querySelector('.filter-counter');
      if (!counterElement) {
        counterElement = document.createElement('span');
        counterElement.className = 'filter-counter';
        tab.appendChild(counterElement);
      }
      counterElement.textContent = counters[filter] || '0';
    }
  });
}

// ===== 1. PENDING ORDERS =====
function loadPendingOrders() {
  const tableBody = document.getElementById("pending-orders");
  if (!tableBody) return;

  // UPDATED: Include "completed" status in the query
  const pendingOrdersQuery = query(
    collection(db, "orders"),
    where("status", "in", [
      "pending_admin", 
      "pending_admin_review", 
      "accepted. waiting to be produced",
      "in progress",
      "confirmed", 
      "assigned", 
      "in_production",
      "ready_for_installation",
      "completed" // ADDED: Include completed orders for filtering
    ])
  );

  onSnapshot(pendingOrdersQuery, (snapshot) => {
    // Store all orders globally for filtering
    allOrders = [];
    
    if (snapshot.empty) {
      showEmptyOrdersState(tableBody);
      updateOrderCountBadge(0);
      hideReviewNotice();
      updateFilterCounters();
      return;
    }

    let rowCount = 0;
    let hasReviewSubmissions = false;
    let pendingReviewCount = 0;
    let assignedCount = 0;
    
    // Collect all orders
    const orders = [];
    snapshot.forEach((docSnap) => {
      orders.push({
        id: docSnap.id,
        data: docSnap.data()
      });
    });
    
    // Sort orders: pending review first, then by date
    orders.sort((a, b) => {
      const aStatus = a.data.status;
      const bStatus = b.data.status;
      
      // Pending review has highest priority
      if (aStatus === "pending_admin_review" && bStatus !== "pending_admin_review") return -1;
      if (bStatus === "pending_admin_review" && aStatus !== "pending_admin_review") return 1;
      
      // Then pending admin
      if (aStatus === "pending_admin" && bStatus !== "pending_admin") return -1;
      if (bStatus === "pending_admin" && aStatus !== "pending_admin") return 1;
      
      // Then accepted waiting for production
      if (aStatus === "accepted. waiting to be produced" && bStatus !== "accepted. waiting to be produced") return -1;
      if (bStatus === "accepted. waiting to be produced" && aStatus !== "accepted. waiting to be produced") return 1;
      
      // Then in progress
      if (aStatus === "in progress" && bStatus !== "in progress") return -1;
      if (bStatus === "in progress" && aStatus !== "in progress") return 1;
      
      // Then assigned orders
      if (aStatus === "assigned" && bStatus !== "assigned") return -1;
      if (bStatus === "assigned" && aStatus !== "assigned") return 1;
      
      // Then by date (newest first)
      const aDate = a.data.createdAt?.toDate() || new Date(0);
      const bDate = b.data.createdAt?.toDate() || new Date(0);
      return bDate - aDate;
    });
    
    // Store all orders
    allOrders = [...orders];
    
    // Update counts
    orders.forEach((orderData) => {
      const order = orderData.data;
      
      if (order.isReviewSubmission) {
        hasReviewSubmissions = true;
      }
      
      if (order.status === "pending_admin" || order.status === "pending_admin_review") {
        pendingReviewCount++;
      }
      
      if (order.status === "assigned") {
        assignedCount++;
      }
    });

    updateOrderCountBadge(pendingReviewCount, assignedCount);
    toggleReviewNotice(hasReviewSubmissions);
    
    // Apply current filter (defaults to 'all')
    applyOrderFilter(currentFilter);
    
    // Update filter counters
    updateFilterCounters();
    
  }, (error) => {
    console.error("Error fetching pending orders:", error);
    showOrdersErrorState(tableBody, error);
    hideReviewNotice();
  });
}

function createOrderRow(orderId, order, index) {
  const row = document.createElement("tr");
  row.className = "slide-in";
  row.style.animationDelay = `${index * 0.05}s`;
  
  const orderDate = formatOrderDate(order);
  const material = order.material || "Panaflex";
  const signageType = order.signageType || order.type || "Custom Signage";
  const statusText = getStatusText(order.status);
  const assignmentInfo = getAssignmentInfo(order);
  
  // Mobile responsive data labels
  const isMobile = window.innerWidth <= 768;
  
  // Check if order is completed
  const isCompleted = order.status === 'completed';
  
  row.innerHTML = `
    <td data-label="Project Type">
      <strong>${signageType}</strong><br>
      <small style="color: #666;">${material}</small>
    </td>
    <td data-label="Quantity" style="${isMobile ? '' : 'text-align: center;'}">${order.quantity || 1}</td>
    <td data-label="Unit" style="${isMobile ? '' : 'text-align: center;'}">${order.unit || "pcs"}</td>
    <td data-label="Total Price" style="${isMobile ? '' : 'text-align: right;'}"><strong>₱${order.totalPrice ? order.totalPrice.toFixed(2) : "0.00"}</strong></td>
    <td data-label="Status">
      <span class="status-badge ${order.status.replace(/\./g, '\\.').replace(/\s/g, '\\ ')}">${statusText}</span>
      ${!isCompleted ? `
        <br>
        <small class="customer-email">${order.customerEmail || "Guest"}</small>
        ${assignmentInfo ? `<br><small style="color: #17a2b8;">${assignmentInfo}</small>` : ''}
        ${order.isReviewSubmission ? 
          '<br><small style="color: #28a745;">(Review Submission - No Payment)</small>' : 
          ''}
        ${order.paymentMethod === 'simulated' ? '<br><small style="color: #28a745;">(Test Payment)</small>' : ''}
      ` : ''}
    </td>
    <td data-label="Date">
      ${!isCompleted ? orderDate : '-'}
    </td>
    <td data-label="Action">
      <div class="action-buttons">
        ${getActionButtons(order, orderId)}
      </div>
    </td>
  `;
  
  return row;
}

function getAssignmentInfo(order) {
  if (order.assignedTo) {
    const assignedDate = order.assignedAt?.toDate()?.toLocaleDateString('en-PH', {
      month: 'short',
      day: 'numeric'
    }) || '';
    
    if (order.assignedToName) {
      return `${order.assignedToName} ${assignedDate ? `(${assignedDate})` : ''}`;
    } else {
      return `Employee ${assignedDate ? `(${assignedDate})` : ''}`;
    }
  }
  return '';
}

function getActionButtons(order, orderId) {
  const status = order.status;
  const buttons = [];
  
  // For completed orders, show only view button
  if (status === 'completed') {
    return `
      <button type="button" class="action-btn view" data-id="${orderId}" title="View Details">
        👁 View
      </button>
    `;
  }
  
  // View button - always available for non-completed orders
  buttons.push(`
    <button type="button" class="action-btn view" data-id="${orderId}" title="View Details">
      👁 View
    </button>
  `);
  
  // Status-based buttons (only for non-completed orders)
  if (status === 'pending_admin' || status === 'pending_admin_review') {
    buttons.push(`
      <button type="button" class="action-btn accept" data-id="${orderId}" title="Accept Order">
        ✓ Accept
      </button>
      <button type="button" class="action-btn reject" data-id="${orderId}" title="Reject Order">
        ✗ Reject
      </button>
    `);
  }
  
  // Start Production button - for accepted orders waiting to be produced
  if (status === 'accepted. waiting to be produced') {
    buttons.push(`
      <button type="button" class="action-btn start-production" data-id="${orderId}" title="Start Production">
        🚀 Start
      </button>
    `);
  }
  
  // Assign button - show for in progress orders AND ready for installation
  if (status === 'in progress' || status === 'confirmed' || status === 'in_production' || status === 'ready_for_installation') {
    const assignTitle = order.assignedTo ? 'Reassign Task' : 'Assign to Task';
    buttons.push(`
      <button type="button" class="action-btn assign" data-id="${orderId}" title="${assignTitle}">
        ${order.assignedTo ? '🔄 Reassign' : '👤 Assign'}
      </button>
    `);
  }
  
  // Complete button - for ready_for_installation or in_production
  if (status === 'ready_for_installation' || status === 'in_production' || status === 'in progress') {
    buttons.push(`
      <button type="button" class="action-btn complete" data-id="${orderId}" title="Mark as Complete">
        ✅ Complete
      </button>
    `);
  }
  
  return buttons.join('');
}

function formatOrderDate(order) {
  if (order.createdAt) {
    return new Date(order.createdAt.toDate()).toLocaleDateString('en-PH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } else if (order.orderDate) {
    return new Date(order.orderDate).toLocaleDateString();
  }
  return "N/A";
}

// UPDATED: Status text function with new statuses
function getStatusText(status) {
  const statusMap = {
    'pending_admin_review': 'Pending Approval',
    'pending_admin': 'Pending Review',
    'accepted. waiting to be produced': 'Accepted - Waiting Production', // NEW
    'in progress': 'In Progress', // NEW
    'confirmed': 'Confirmed',
    'assigned': 'Assigned',
    'in_production': 'In Production',
    'ready_for_installation': 'Ready for Install',
    'completed': 'Completed',
    'rejected': 'Rejected'
  };
  return statusMap[status] || status;
}

function showEmptyOrdersState(tableBody) {
  tableBody.innerHTML = `
    <tr>
      <td colspan="7" style="text-align:center; padding: 60px 20px;">
        <div class="empty-state">
          <div class="empty-state-icon">📭</div>
          <h4>No Active Orders</h4>
          <p>All orders have been processed or completed.</p>
          <p><small>New orders will appear here automatically.</small></p>
        </div>
      </td>
    </tr>
  `;
}

function showOrdersErrorState(tableBody, error) {
  tableBody.innerHTML = `
    <tr>
      <td colspan="7" style="text-align:center; padding: 40px 20px; color: #dc3545;">
        <div class="empty-state">
          <div class="empty-state-icon">⚠️</div>
          <h4>Error Loading Orders</h4>
          <p>${error.message}</p>
          <p><small>Please check your connection and refresh the page.</small></p>
        </div>
      </td>
    </tr>
  `;
}

function updateOrderCountBadge(pendingCount, assignedCount) {
  const countElement = document.querySelector(".order-count-badge");
  if (countElement) {
    if (pendingCount > 0) {
      countElement.textContent = `${pendingCount} pending`;
      countElement.style.background = 'linear-gradient(135deg, #ffc107, #e0a800)';
      countElement.classList.add('pulse');
    } else if (assignedCount > 0) {
      countElement.textContent = `${assignedCount} assigned`;
      countElement.style.background = 'linear-gradient(135deg, #17a2b8, #138496)';
      countElement.classList.remove('pulse');
    } else {
      countElement.textContent = 'All good';
      countElement.style.background = 'linear-gradient(135deg, #28a745, #1e7e34)';
      countElement.classList.remove('pulse');
    }
  }
}

function toggleReviewNotice(show) {
  const reviewNotice = document.getElementById('review-notice');
  if (reviewNotice) {
    reviewNotice.style.display = show ? 'flex' : 'none';
    if (show) {
      reviewNotice.classList.add('slide-in');
    }
  }
}

function hideReviewNotice() {
  const reviewNotice = document.getElementById('review-notice');
  if (reviewNotice) reviewNotice.style.display = 'none';
}

// ===== 2. ORDER ACTION HANDLERS =====
function attachOrderActionListeners() {
  // Accept order (new workflow)
  attachButtonListeners(".action-btn.accept", async (orderId) => {
    if (confirm("Are you sure you want to accept this order? It will move to 'Accepted - Waiting Production' status.")) {
      await updateOrderStatus(orderId, "accepted. waiting to be produced", "Order accepted and waiting for production!");
    }
  });

  // Start production (new workflow)
  attachButtonListeners(".action-btn.start-production", async (orderId) => {
    if (confirm("Start production for this order? Status will change to 'In Progress'.")) {
      await updateOrderStatus(orderId, "in progress", "Production started! Order is now in progress.");
    }
  });

  // Confirm order (old workflow - kept for compatibility)
  attachButtonListeners(".action-btn.confirm", async (orderId) => {
    if (confirm("Are you sure you want to confirm this order?")) {
      await updateOrderStatus(orderId, "confirmed", "Order confirmed and ready for production!");
    }
  });

  attachButtonListeners(".action-btn.reject", async (orderId) => {
    const reason = prompt("Please enter reason for rejection:", "Customer requested cancellation");
    if (reason !== null) {
      await updateOrderStatus(orderId, "rejected", "Order rejected: " + reason);
    }
  });

  attachButtonListeners(".action-btn.view", async (orderId) => {
    await viewOrderDetails(orderId);
  });

  attachButtonListeners(".action-btn.assign", async (orderId) => {
    await assignOrderToTask(orderId);
  });

  attachButtonListeners(".action-btn.complete", async (orderId) => {
    if (confirm("Mark this order as completed?")) {
      await updateOrderStatus(orderId, "completed", "Order marked as completed!");
    }
  });
}

function attachButtonListeners(selector, callback) {
  document.querySelectorAll(selector).forEach(button => {
    button.addEventListener("click", async (e) => {
      e.preventDefault();
      const orderId = button.getAttribute("data-id");
      
      // Add ripple effect
      button.classList.add('ripple');
      setTimeout(() => button.classList.remove('ripple'), 1000);
      
      await callback(orderId);
    });
  });
}

// UPDATED: Status update function with new statuses
async function updateOrderStatus(orderId, status, message) {
  try {
    const orderRef = doc(db, "orders", orderId);
    const orderSnap = await getDoc(orderRef);
    
    if (!orderSnap.exists()) {
      throw new Error("Order not found");
    }
    
    const order = orderSnap.data();
    const isReviewSubmission = order.isReviewSubmission || false;
    
    const updateData = {
      status: status,
      updatedAt: Timestamp.now(),
      ...(status === "accepted. waiting to be produced" && { 
        acceptedAt: Timestamp.now(),
        acceptedBy: "Admin",
        stage: "awaiting_production"
      }),
      ...(status === "in progress" && { 
        inProgressAt: Timestamp.now(),
        stage: "production"
      }),
      ...(status === "confirmed" && { 
        confirmedAt: Timestamp.now(),
        confirmedBy: "Admin",
        stage: "in_production"
      }),
      ...(status === "rejected" && { 
        rejectedAt: Timestamp.now(),
        rejectedBy: "Admin",
        stage: "cancelled"
      }),
      ...(status === "completed" && { 
        completedAt: Timestamp.now(),
        completedBy: "Admin"
      })
    };
    
    // Handle review submissions differently
    if (status === "accepted. waiting to be produced" && isReviewSubmission) {
      updateData.paymentStatus = "pending";
      updateData.notes = "Review submission accepted. Awaiting production assignment.";
    }
    
    await updateDoc(orderRef, updateData);
    
    // Show appropriate notification
    if (status === 'accepted. waiting to be produced') {
      showNotification('success', message);
    } else if (status === 'in progress') {
      showNotification('success', message);
    } else if (status === 'confirmed') {
      showNotification('success', message);
    } else {
      showNotification('info', message);
    }
    
  } catch (error) {
    console.error("Error updating order:", error);
    showNotification('error', `Update Failed: ${error.message}`);
  }
}

// ===== 3. VIEW ORDER DETAILS =====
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
    showNotification('error', `Could not load order details: ${error.message}`);
  }
}

function showOrderDetailsModal(orderId, order) {
  const modal = createModal(`
    <div class="modal-header">
      <h2>Order Details</h2>
      <button class="modal-close">×</button>
    </div>
    
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px;">
      <div style="background: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h4 style="margin-top: 0; color: #555;">Order Information</h4>
        <p><strong>Order ID:</strong> ${order.orderId || "N/A"}</p>
        <p><strong>Customer Name:</strong> ${order.customerName || "N/A"}</p>
        <p><strong>Customer Email:</strong> ${order.customerEmail || "Guest"}</p>
        <p><strong>Phone:</strong> ${order.customerPhone || "N/A"}</p>
        <p><strong>Address:</strong> ${order.customerAddress || "N/A"}</p>
        <p><strong>Payment Method:</strong> ${getPaymentMethodText(order)}</p>
        ${order.isReviewSubmission ? 
          '<p><strong>Type:</strong> <span style="color: #28a745; font-weight: bold;">Review Submission</span></p>' : 
          ''}
      </div>
      
      <div style="background: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h4 style="margin-top: 0; color: #555;">Status & Dates</h4>
        <p><strong>Status:</strong> ${getStatusBadge(order.status)}</p>
        ${order.assignedToName ? `
          <p><strong>Assigned To:</strong> ${order.assignedToName} (${order.assignedToRole || 'Employee'})</p>
          <p><strong>Assigned On:</strong> ${formatDateTime(order.assignedAt)}</p>
          ${order.deadline ? `<p><strong>Deadline:</strong> ${new Date(order.deadline).toLocaleDateString()}</p>` : ''}
        ` : ''}
        <p><strong>Created:</strong> ${formatDateTime(order.createdAt)}</p>
        <p><strong>Updated:</strong> ${formatDateTime(order.updatedAt)}</p>
        ${order.acceptedAt ? `<p><strong>Accepted:</strong> ${formatDateTime(order.acceptedAt)}</p>` : ''}
        ${order.inProgressAt ? `<p><strong>Production Started:</strong> ${formatDateTime(order.inProgressAt)}</p>` : ''}
        ${order.confirmedAt ? `<p><strong>Confirmed:</strong> ${formatDateTime(order.confirmedAt)}</p>` : ''}
      </div>
    </div>
    
    ${getSignageDetailsHTML(order)}
    ${getPricingDetailsHTML(order)}
    ${getDesignPreviewHTML(orderId, order)}
    
    <div style="display: flex; gap: 10px; justify-content: flex-end; margin-top: 25px; padding-top: 20px; border-top: 1px solid #e9ecef;">
      <button onclick="this.closest('.modal-overlay').remove()" class="action-btn view" style="background: #6c757d;">
        Close
      </button>
      
      ${order.status === 'pending_admin' || order.status === 'pending_admin_review' ? `
      <button onclick="acceptOrderFromModal('${orderId}')" class="action-btn accept">
        Accept Order
      </button>
      ` : ''}
      
      ${order.status === 'accepted. waiting to be produced' ? `
      <button onclick="startProductionFromModal('${orderId}')" class="action-btn start-production">
        🚀 Start Production
      </button>
      ` : ''}
      
      ${(order.status === 'in progress' || order.status === 'confirmed' || order.status === 'ready_for_installation') && !order.assignedTo ? `
      <button onclick="assignOrderFromModal('${orderId}')" class="action-btn assign">
        Assign Order
      </button>
      ` : ''}
      
      ${(order.status === 'in progress' || order.status === 'confirmed' || order.status === 'in_production' || status === 'ready_for_installation') && order.assignedTo ? `
      <button onclick="reassignOrderFromModal('${orderId}')" class="action-btn assign" style="background: #17a2b8;">
        🔄 Reassign
      </button>
      ` : ''}
      
      ${(order.status === 'in progress' || order.status === 'in_production' || order.status === 'ready_for_installation') ? `
      <button onclick="completeOrderFromModal('${orderId}')" class="action-btn complete">
        ✅ Complete
      </button>
      ` : ''}
    </div>
  `);
  
  document.body.appendChild(modal);
  
  // Define modal functions
  window.acceptOrderFromModal = async function(orderId) {
    if (confirm("Are you sure you want to accept this order?")) {
      await updateOrderStatus(orderId, "accepted. waiting to be produced", "Order accepted from details view!");
      document.querySelector('.modal-overlay').remove();
    }
  };
  
  window.startProductionFromModal = async function(orderId) {
    if (confirm("Start production for this order?")) {
      await updateOrderStatus(orderId, "in progress", "Production started from details view!");
      document.querySelector('.modal-overlay').remove();
    }
  };
  
  window.assignOrderFromModal = async function(orderId) {
    document.querySelector('.modal-overlay').remove();
    await assignOrderToTask(orderId);
  };
  
  window.reassignOrderFromModal = async function(orderId) {
    document.querySelector('.modal-overlay').remove();
    await assignOrderToTask(orderId);
  };
  
  window.completeOrderFromModal = async function(orderId) {
    if (confirm("Mark this order as completed?")) {
      await updateOrderStatus(orderId, "completed", "Order completed from details view!");
      document.querySelector('.modal-overlay').remove();
    }
  };
  
  window.openDesignViewer = function(firebaseId, orderId) {
    document.querySelector('.modal-overlay').remove();
    const viewerUrl = `design-viewer.html?id=${orderId}&firebaseId=${firebaseId}&mode=admin`;
    window.open(viewerUrl, '_blank', 'width=1200,height=800,scrollbars=yes,resizable=yes');
  };
}

function getPaymentMethodText(order) {
  if (order.paymentMethod === 'simulated') return 'Test Payment';
  if (order.isReviewSubmission) return 'Pending (Review Submission)';
  return order.paymentMethod || 'PayPal';
}

function getStatusBadge(status) {
  const statusClass = status === 'pending_admin_review' ? 'pending' : status.replace(/\./g, '\\.').replace(/\s/g, '\\ ');
  const statusText = getStatusText(status);
  return `<span class="status-badge ${statusClass}">${statusText}</span>`;
}

function formatDateTime(timestamp) {
  if (!timestamp) return "N/A";
  return new Date(timestamp.toDate()).toLocaleString('en-PH');
}

function getSignageDetailsHTML(order) {
  return `
    <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
      <h4 style="margin-top: 0; color: #555;">Signage Details</h4>
      
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
        <div>
          <p><strong>Signage Type:</strong> ${order.signageType || "N/A"}</p>
          <p><strong>Material:</strong> ${order.material || "Panaflex"}</p>
          <p><strong>Project Type:</strong> ${order.projectType || "Panaflex Signage"}</p>
        </div>
        <div>
          <p><strong>Quantity:</strong> ${order.quantity || 1} ${order.unit || "pcs"}</p>
          <p><strong>Shape Type:</strong> ${order.shapeType || "Custom"}</p>
          <p><strong>Design Elements:</strong> ${order.textElements || 0} text, ${order.imageElements || 0} images</p>
        </div>
      </div>
      
      ${order.dimensions ? `
      <div style="background: white; padding: 15px; border-radius: 5px; margin-top: 10px;">
        <h5 style="margin-top: 0;">Dimensions</h5>
        <p><strong>Width:</strong> ${order.dimensions.width || "N/A"} ft</p>
        <p><strong>Height:</strong> ${order.dimensions.height || "N/A"} ft</p>
        <p><strong>Area:</strong> ${order.dimensions.area || "N/A"} sq. ft.</p>
      </div>
      ` : ''}
    </div>
  `;
}

function getPricingDetailsHTML(order) {
  return `
    <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
      <h4 style="margin-top: 0; color: #555;">Pricing</h4>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
        <div>
          <p><strong>Total Price:</strong> ₱${order.totalPrice ? order.totalPrice.toFixed(2) : "0.00"}</p>
          <p><strong>Test Payment Amount:</strong> ₱${order.testPaymentAmount ? order.testPaymentAmount.toFixed(2) : "10.00"}</p>
        </div>
        <div>
          <p><strong>Payment Status:</strong> ${order.paymentStatus || (order.isReviewSubmission ? "Pending" : "N/A")}</p>
          <p><strong>Payment ID:</strong> ${order.paymentId ? order.paymentId.substring(0, 20) + "..." : "N/A"}</p>
        </div>
      </div>
    </div>
  `;
}

function getDesignPreviewHTML(orderId, order) {
  const hasDesignState = order.designState || order.designStateCompressed;
  
  return `
    <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
      <h4 style="margin-top: 0; color: #555;">Design Preview</h4>
      ${hasDesignState ? 
        `<div style="display: flex; flex-direction: column; gap: 10px;">
          <button onclick="window.openDesignViewer('${orderId}', '${order.orderId || "N/A"}')" class="action-btn view hover-lift" style="font-size: 15px; padding: 12px 25px;">
            🔍 View 3D Design
          </button>
          <p style="margin: 0; color: #666; font-size: 14px;">
            View the customer's 3D design visualization with all text, images, and customization.
          </p>
        </div>` : 
        `<div style="text-align: center; padding: 20px; color: #666;">
          <div style="font-size: 40px; margin-bottom: 10px;">📐</div>
          <p style="margin: 0;">No 3D design available for this order.</p>
          <p style="margin: 5px 0 0 0; font-size: 13px;">This order was created before design saving was implemented.</p>
        </div>`
      }
    </div>
  `;
}

// ===== 4. ASSIGN ORDER TO TASK =====
async function assignOrderToTask(orderId) {
  try {
    const docRef = doc(db, "orders", orderId);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      const order = docSnap.data();
      const employees = await fetchEmployees();
      
      if (employees.length === 0) {
        showNotification('warning', 'No employees found. Please add employees first.');
        return;
      }
      
      showAssignmentModal(order, orderId, employees);
    }
  } catch (error) {
    console.error("Error loading order for assignment:", error);
    showNotification('error', `Could not load order: ${error.message}`);
  }
}

async function fetchEmployees() {
  try {
    const employeesQuery = query(
      collection(db, "users"),
      where("role", "==", "Employee")
    );
    
    const querySnapshot = await getDocs(employeesQuery);
    const employees = [];
    
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      employees.push({
        id: doc.id,
        firstName: data.firstName || "",
        lastName: data.lastName || "",
        email: data.email || "",
        employeeRole: data.employeeRole || "Fabricator",
        contactNumber: data.contactNumber || ""
      });
    });
    
    return employees.sort((a, b) => a.employeeRole.localeCompare(b.employeeRole));
  } catch (error) {
    console.error("Error fetching employees:", error);
    return [];
  }
}

function showAssignmentModal(order, orderId, employees) {
  const isReassign = order.assignedTo ? true : false;
  const currentStatus = order.status;
  
  const modal = createModal(`
    <div class="modal-header">
      <h2>${isReassign ? 'Reassign' : 'Assign'} Order to Employee</h2>
      <button class="modal-close">×</button>
    </div>
    
    <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 25px;" class="slide-in">
      <p><strong>Order:</strong> ${order.signageType || "Panaflex Signage"}</p>
      <p><strong>Customer:</strong> ${order.customerEmail || "Guest"}</p>
      <p><strong>Current Status:</strong> ${getStatusText(currentStatus)}</p>
      ${isReassign ? `
        <p><strong>Currently Assigned To:</strong> ${order.assignedToName || 'Unknown Employee'}</p>
        <p style="color: #ffc107; font-weight: bold;">⚠️ This will reassign the order to a different employee.</p>
      ` : ''}
      ${order.isReviewSubmission ? 
        '<p style="color: #28a745; font-weight: bold;">⚠️ This is a review submission (no payment yet)</p>' : 
        ''}
    </div>
    
    <div style="margin-bottom: 20px;">
      <label style="display: block; margin-bottom: 8px; font-weight: 600; color: #333;">Select Employee *</label>
      <select id="employee-select" style="
        width: 100%;
        padding: 12px 15px;
        border: 2px solid #dee2e6;
        border-radius: 8px;
        font-size: 15px;
        background: white;
        transition: border-color 0.3s;
      " class="slide-in">
        <option value="">-- Select an employee --</option>
        ${employees.map(emp => {
          const isCurrent = emp.id === order.assignedTo;
          return `
            <option value="${emp.id}" 
                    data-name="${emp.firstName} ${emp.lastName}" 
                    data-role="${emp.employeeRole}"
                    ${isCurrent ? 'selected' : ''}>
              ${emp.firstName} ${emp.lastName} - ${emp.employeeRole}
              ${isCurrent ? ' (Currently Assigned)' : ''}
            </option>
          `;
        }).join('')}
      </select>
      <small style="display: block; margin-top: 5px; color: #6c757d;">Select an employee to assign this task to</small>
    </div>
    
    <div style="margin-bottom: 20px;">
      <label style="display: block; margin-bottom: 8px; font-weight: 600; color: #333;">Task Deadline *</label>
      <input type="date" id="task-deadline" style="
        width: 100%;
        padding: 12px 15px;
        border: 2px solid #dee2e6;
        border-radius: 8px;
        font-size: 15px;
        background: white;
        transition: border-color 0.3s;
      " class="slide-in" value="${order.deadline || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}">
      <small style="display: block; margin-top: 5px; color: #6c757d;">Set the deadline for task completion</small>
    </div>
    
    <div style="margin-bottom: 25px;">
      <label style="display: block; margin-bottom: 8px; font-weight: 600; color: #333;">Additional Notes (Optional)</label>
      <textarea id="task-notes" placeholder="Add any special instructions, requirements, or notes for the employee..." style="
        width: 100%;
        padding: 12px 15px;
        border: 2px solid #dee2e6;
        border-radius: 8px;
        font-size: 15px;
        min-height: 100px;
        resize: vertical;
        background: white;
        transition: border-color 0.3s;
        font-family: inherit;
      " class="slide-in">${order.assignmentNotes || ''}</textarea>
      <small style="display: block; margin-top: 5px; color: #6c757d;">Add any specific instructions for the assigned employee</small>
    </div>
    
    <div style="display: flex; gap: 15px; justify-content: flex-end;">
      <button id="cancel-assign" class="action-btn view ripple" style="background: #6c757d;">
        Cancel
      </button>
      <button id="assign-task-btn" class="action-btn assign ripple hover-lift">
        ${isReassign ? '🔄 Reassign Task' : '👤 Assign Task'}
      </button>
    </div>
  `);
  
  document.body.appendChild(modal);
  
  const employeeSelect = document.getElementById('employee-select');
  const deadlineInput = document.getElementById('task-deadline');
  const notesInput = document.getElementById('task-notes');
  
  employeeSelect.addEventListener('focus', () => {
    employeeSelect.style.borderColor = '#d00000';
  });
  
  employeeSelect.addEventListener('blur', () => {
    employeeSelect.style.borderColor = employeeSelect.value ? '#28a745' : '#dee2e6';
  });
  
  deadlineInput.addEventListener('focus', () => {
    deadlineInput.style.borderColor = '#d00000';
  });
  
  deadlineInput.addEventListener('blur', () => {
    deadlineInput.style.borderColor = '#dee2e6';
  });
  
  document.getElementById('cancel-assign').addEventListener('click', () => {
    modal.classList.add('fade-out');
    setTimeout(() => modal.remove(), 300);
  });
  
  document.getElementById('assign-task-btn').addEventListener('click', async () => {
    await handleAssignment(orderId, employeeSelect, deadlineInput, notesInput, modal, isReassign, currentStatus);
  });
}

async function handleAssignment(orderId, employeeSelect, deadlineInput, notesInput, modal, isReassign, currentStatus) {
  const selectedOption = employeeSelect.options[employeeSelect.selectedIndex];
  const employeeId = employeeSelect.value;
  const employeeName = selectedOption.getAttribute('data-name');
  const employeeRole = selectedOption.getAttribute('data-role');
  const deadline = deadlineInput.value;
  const notes = notesInput.value.trim();
  
  if (!employeeId) {
    showNotification('warning', 'Please select an employee');
    employeeSelect.style.borderColor = '#dc3545';
    employeeSelect.classList.add('shake');
    setTimeout(() => employeeSelect.classList.remove('shake'), 500);
    return;
  }
  
  if (!deadline) {
    showNotification('warning', 'Please select a deadline');
    deadlineInput.style.borderColor = '#dc3545';
    deadlineInput.classList.add('shake');
    setTimeout(() => deadlineInput.classList.remove('shake'), 500);
    return;
  }
  
  try {
    const orderRef = doc(db, "orders", orderId);
    
    // Show loading state
    const assignBtn = document.getElementById('assign-task-btn');
    const originalText = assignBtn.innerHTML;
    assignBtn.innerHTML = '<span class="loading"></span> Assigning...';
    assignBtn.disabled = true;
    
    const updateData = {
      status: "assigned",
      assignedTo: employeeId,
      assignedToName: employeeName,
      assignedToRole: employeeRole,
      assignedAt: Timestamp.now(),
      deadline: deadline,
      assignmentNotes: notes || "",
      updatedAt: Timestamp.now()
    };
    
    // If order was "in progress", "ready_for_installation", or similar, keep the same status but assigned
    if (currentStatus === "in progress" || currentStatus === "ready_for_installation" || currentStatus === "in_production") {
      updateData.status = currentStatus;
    }
    
    // Only update stage if it's not already in production
    const orderSnap = await getDoc(orderRef);
    if (orderSnap.exists()) {
      const currentOrder = orderSnap.data();
      if (!currentOrder.stage || currentOrder.stage !== 'in_production') {
        updateData.stage = "in_production";
      }
    }
    
    await updateDoc(orderRef, updateData);
    
    // Reset button
    assignBtn.innerHTML = originalText;
    assignBtn.disabled = false;
    
    modal.classList.add('fade-out');
    setTimeout(() => modal.remove(), 300);
    
    showNotification('success', `Order ${isReassign ? 'reassigned' : 'assigned'} to ${employeeName}`);
    
  } catch (error) {
    console.error("Error assigning order:", error);
    showNotification('error', `Failed to ${isReassign ? 'reassign' : 'assign'} order: ${error.message}`);
    
    // Reset button on error
    const assignBtn = document.getElementById('assign-task-btn');
    assignBtn.innerHTML = isReassign ? '🔄 Reassign Task' : '👤 Assign Task';
    assignBtn.disabled = false;
  }
}

// ===== 5. INVENTORY STATUS =====
function loadInventory() {
  const inventoryTable = document.getElementById("inventory-status");
  if (!inventoryTable) return;

  onSnapshot(collection(db, "inventory"), (snapshot) => {
    inventoryTable.innerHTML = "";
    
    if (snapshot.empty) {
      showEmptyInventoryState(inventoryTable);
      updateInventoryBadge(0);
      return;
    }

    let lowStockCount = 0;
    snapshot.forEach((doc, index) => {
      const item = doc.data();
      if (item.quantity <= 5) lowStockCount++;
      
      const row = createInventoryRow(item);
      row.style.animationDelay = `${index * 0.1}s`;
      row.classList.add('slide-in');
      inventoryTable.appendChild(row);
    });

    updateInventoryBadge(lowStockCount);
    
  }, (error) => {
    console.error("Error fetching inventory:", error);
    showInventoryErrorState(inventoryTable, error);
    updateInventoryBadge(0);
  });
}

function createInventoryRow(item) {
  const status = item.quantity <= 5 ? "Low Stock" : "Available";
  const statusClass = item.quantity <= 5 ? "low-stock" : "available";
  const quantityColor = item.quantity <= 5 ? "#dc3545" : item.quantity <= 10 ? "#ffc107" : "#28a745";
  
  const row = document.createElement("tr");
  row.innerHTML = `
    <td data-label="Material"><strong>${item.material || "N/A"}</strong></td>
    <td data-label="Quantity">
      <div style="display: flex; align-items: center; gap: 15px;">
        <div style="font-weight: bold; color: ${quantityColor}; font-size: 16px;">
          ${item.quantity || 0} units
        </div>
        <div style="width: 12px; height: 12px; background: ${quantityColor}; border-radius: 50%;"></div>
      </div>
    </td>
    <td data-label="Status"><span class="status-badge ${statusClass}">${status}</span></td>
  `;
  return row;
}

function showEmptyInventoryState(table) {
  table.innerHTML = `
    <tr>
      <td colspan="3" style="text-align:center; padding: 60px 20px;">
        <div class="empty-state">
          <div class="empty-state-icon">📦</div>
          <h4>No Inventory Data</h4>
      <p>Inventory data will appear here when available.</p>
        </div>
      </td>
    </tr>
  `;
}

function showInventoryErrorState(table, error) {
  table.innerHTML = `
    <tr>
      <td colspan="3" style="text-align:center; padding: 40px 20px; color: #dc3545;">
        <div class="empty-state">
          <div class="empty-state-icon">⚠️</div>
          <h4>Error Loading Inventory</h4>
          <p>${error.message}</p>
        </div>
      </td>
    </tr>
  `;
}

function updateInventoryBadge(lowStockCount) {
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
}

// ===== 6. NOTIFICATION SYSTEM =====
function setupNewOrderNotifications() {
  const newOrdersQuery = query(
    collection(db, "orders"),
    where("status", "in", ["pending_admin", "pending_admin_review"])
  );
  
  let lastCount = 0;
  let isFirstLoad = true;
  
  onSnapshot(newOrdersQuery, (snapshot) => {
    const currentCount = snapshot.size;
    
    if (currentCount > lastCount && !isFirstLoad) {
      showNewOrderNotification(currentCount);
    }
    
    lastCount = currentCount;
    isFirstLoad = false;
  });
}

function showNewOrderNotification(count) {
  try {
    const audio = new Audio('https://assets.mixkit.co/sfx/preview/mixkit-correct-answer-tone-2870.mp3');
    audio.volume = 0.3;
    audio.play().catch(e => console.log("Audio play failed:", e));
  } catch (e) {
    console.log("Audio notification not supported");
  }
  
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("📦 New Order Received!", {
      body: `You have ${count} pending order${count > 1 ? 's' : ''} waiting for review`,
      icon: "https://cdn-icons-png.flaticon.com/512/3135/3135715.png"
    });
  }
  
  showNotification('info', `New order received! You have ${count} pending order${count > 1 ? 's' : ''} to review.`);
}

function setupNotificationPermission() {
  if ("Notification" in window && Notification.permission === "default") {
    setTimeout(() => {
      showPermissionPrompt();
    }, 5000);
  }
}

function showPermissionPrompt() {
  const prompt = createModal(`
    <div style="text-align: center; padding: 20px;">
      <div style="font-size: 40px; margin-bottom: 15px; animation: bounce 2s infinite;">🔔</div>
      <h3 style="margin-bottom: 10px; color: #333;">Enable Notifications?</h3>
      <p style="margin-bottom: 20px; color: #666; line-height: 1.5;">
        Get real-time notifications when new orders arrive. Never miss an order!
      </p>
      <div style="display: flex; gap: 15px; justify-content: center;">
        <button id="enable-notifications" class="action-btn accept ripple" style="padding: 12px 25px;">
          Enable Notifications
        </button>
        <button id="dismiss-notifications" class="action-btn view ripple" style="background: #6c757d; padding: 12px 25px;">
          Not Now
        </button>
      </div>
    </div>
  `);
  
  document.getElementById('enable-notifications').addEventListener('click', () => {
    Notification.requestPermission().then(permission => {
      console.log("Notification permission:", permission);
      prompt.classList.add('fade-out');
      setTimeout(() => prompt.remove(), 300);
    });
  });
  
  document.getElementById('dismiss-notifications').addEventListener('click', () => {
    prompt.classList.add('fade-out');
    setTimeout(() => prompt.remove(), 300);
  });
  
  setTimeout(() => {
    if (document.body.contains(prompt)) {
      prompt.classList.add('fade-out');
      setTimeout(() => prompt.remove(), 300);
    }
  }, 10000);
}

// ===== 7. UTILITY FUNCTIONS =====
function createModal(content) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay fade-in';
  modal.innerHTML = `
    <div class="modal-content slide-in">
      ${content}
    </div>
  `;
  
  modal.querySelector('.modal-close')?.addEventListener('click', () => {
    modal.classList.add('fade-out');
    setTimeout(() => modal.remove(), 300);
  });
  
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.add('fade-out');
      setTimeout(() => modal.remove(), 300);
    }
  });
  
  return modal;
}

function showNotification(type, message) {
  const types = {
    success: { bg: '#28a745', icon: '✓', title: 'Success' },
    error: { bg: '#dc3545', icon: '✗', title: 'Error' },
    warning: { bg: '#ffc107', icon: '⚠', title: 'Warning', color: '#000' },
    info: { bg: '#17a2b8', icon: 'ℹ', title: 'Info' }
  };
  
  const config = types[type] || types.info;
  
  const notification = document.createElement('div');
  notification.className = 'slide-in-right';
  notification.style.cssText = `
    position: fixed;
    top: 30px;
    right: 30px;
    background: ${config.bg};
    color: ${config.color || 'white'};
    padding: 18px 24px;
    border-radius: 10px;
    box-shadow: 0 8px 25px rgba(0,0,0,0.2);
    z-index: 9999;
    max-width: 350px;
    display: flex;
    align-items: center;
    gap: 15px;
    backdrop-filter: blur(10px);
    cursor: pointer;
  `;
  
  notification.innerHTML = `
    <div style="font-size: 26px;">${config.icon}</div>
    <div>
      <strong style="font-size: 16px; display: block; margin-bottom: 4px;">${config.title}</strong>
      <div style="font-size: 14px; line-height: 1.4;">${message}</div>
    </div>
  `;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.classList.remove('slide-in-right');
    notification.classList.add('slide-out-right');
    setTimeout(() => notification.remove(), 300);
  }, 5000);
  
  notification.addEventListener('click', () => {
    notification.classList.remove('slide-in-right');
    notification.classList.add('slide-out-right');
    setTimeout(() => notification.remove(), 300);
  });
}

// ===== 8. INITIALIZE DASHBOARD =====
document.addEventListener('DOMContentLoaded', initializeDashboard);

// Auto-refresh safety
let isDashboardLoaded = false;

function reloadDashboard() {
  if (!isDashboardLoaded) {
    loadPendingOrders();
    loadInventory();
    isDashboardLoaded = true;
  }
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    reloadDashboard();
  }
});
  
// Initial load
reloadDashboard();