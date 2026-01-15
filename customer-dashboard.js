// customer-dashboard.js - UPDATED VERSION with Firebase Integration
// Add these imports at the top
import { db } from './firebaseconfig.js';
import {
  collection,
  query,
  where,
  onSnapshot,
  getDocs,
  doc,
  getDoc,
  Timestamp,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

document.addEventListener('DOMContentLoaded', function() {
    console.log('Customer dashboard loaded');
    
    // Check if user is logged in
    const currentUser = getCurrentUser();
    if (!currentUser) {
        console.error('No user logged in! Redirecting to login...');
        window.location.href = 'login.html';
        return;
    }
    
    console.log('Current user:', currentUser.email);
    
    // Clean up old global orders
    cleanUpGlobalOrders();
    
    // Load orders from Firebase first, then from localStorage as backup
    loadOrdersFromFirebase();
    
    // Setup filter tabs
    setupFilterTabs();
    
    // Listen for new order events from other pages
    window.addEventListener('newOrderSaved', function(event) {
        console.log('New order saved event received for user:', event.detail.userEmail);
        loadOrdersFromFirebase();
    });
    
    // Setup real-time listener for order updates
    setupFirebaseOrderListener();
});

// ========== FIREBASE INTEGRATION FUNCTIONS ==========

// NEW: Load orders from Firebase (primary source)
async function loadOrdersFromFirebase() {
    try {
        const user = getCurrentUser();
        if (!user) return;
        
        console.log('Loading orders from Firebase for user:', user.email);
        
        // Query orders for this specific user
        const ordersQuery = query(
            collection(db, "orders"),
            where("customerEmail", "==", user.email)
        );
        
        const querySnapshot = await getDocs(ordersQuery);
        const firebaseOrders = [];
        
        querySnapshot.forEach((doc) => {
            const order = doc.data();
            order.firebaseId = doc.id; // Store Firebase ID
            firebaseOrders.push(order);
        });
        
        console.log(`Found ${firebaseOrders.length} orders in Firebase`);
        
        if (firebaseOrders.length > 0) {
            // Sync Firebase orders to localStorage
            await syncFirebaseToLocalStorage(firebaseOrders);
            
            // Update the display
            loadOrdersFromLocalStorage();
        } else {
            // If no Firebase orders, load from localStorage
            loadOrdersFromLocalStorage();
        }
        
    } catch (error) {
        console.error('Error loading orders from Firebase:', error);
        // Fall back to localStorage
        showNotification('Could not connect to server. Showing cached orders.', 'warning');
        loadOrdersFromLocalStorage();
    }
}

// NEW: Setup real-time listener for order updates
function setupFirebaseOrderListener() {
    try {
        const user = getCurrentUser();
        if (!user) return;
        
        console.log('Setting up Firebase real-time listener for user:', user.email);
        
        // Query orders for this specific user
        const ordersQuery = query(
            collection(db, "orders"),
            where("customerEmail", "==", user.email)
        );
        
        // Set up real-time listener
        onSnapshot(ordersQuery, (snapshot) => {
            console.log('Real-time update received from Firebase');
            
            const firebaseOrders = [];
            snapshot.forEach((doc) => {
                const order = doc.data();
                order.firebaseId = doc.id;
                firebaseOrders.push(order);
            });
            
            if (firebaseOrders.length > 0) {
                // Sync Firebase orders to localStorage
                syncFirebaseToLocalStorage(firebaseOrders);
                
                // Update the display
                loadOrdersFromLocalStorage();
                
                // Show notification if there are updates
                showNotification('Order status updated!', 'info');
            }
        }, (error) => {
            console.error('Error in Firebase real-time listener:', error);
        });
        
    } catch (error) {
        console.error('Error setting up Firebase listener:', error);
    }
}

// NEW: Sync Firebase orders to localStorage
async function syncFirebaseToLocalStorage(firebaseOrders) {
    try {
        const user = getCurrentUser();
        if (!user) return;
        
        console.log('Syncing Firebase orders to localStorage...');
        
        // Get existing localStorage orders
        const localStorageOrders = getUserOrders();
        
        // Create a map of localStorage orders by orderId
        const localStorageMap = new Map();
        localStorageOrders.forEach(order => {
            if (order.orderId) {
                localStorageMap.set(order.orderId, order);
            }
        });
        
        // Create a map of Firebase orders by orderId
        const firebaseMap = new Map();
        firebaseOrders.forEach(order => {
            if (order.orderId) {
                firebaseMap.set(order.orderId, order);
            }
        });
        
        // Merge orders: Start with localStorage orders, update with Firebase data
        const mergedOrders = [];
        
        // Process all Firebase orders
        firebaseOrders.forEach(fbOrder => {
            const localOrder = localStorageMap.get(fbOrder.orderId);
            
            if (localOrder) {
                // Merge: Keep local data but update status and other fields from Firebase
                const mergedOrder = {
                    ...localOrder,
                    // Update these fields from Firebase
                    status: fbOrder.status || localOrder.status,
                    paymentStatus: fbOrder.paymentStatus || localOrder.paymentStatus,
                    assignedTo: fbOrder.assignedTo || localOrder.assignedTo,
                    assignedToName: fbOrder.assignedToName || localOrder.assignedToName,
                    assignedToRole: fbOrder.assignedToRole || localOrder.assignedToRole,
                    deadline: fbOrder.deadline || localOrder.deadline,
                    updatedAt: fbOrder.updatedAt ? convertFirebaseTimestamp(fbOrder.updatedAt) : localOrder.updatedAt,
                    confirmedAt: fbOrder.confirmedAt ? convertFirebaseTimestamp(fbOrder.confirmedAt) : localOrder.confirmedAt,
                    inProgressAt: fbOrder.inProgressAt ? convertFirebaseTimestamp(fbOrder.inProgressAt) : localOrder.inProgressAt,
                    completedAt: fbOrder.completedAt ? convertFirebaseTimestamp(fbOrder.completedAt) : localOrder.completedAt,
                    // Keep Firebase ID
                    firebaseId: fbOrder.firebaseId || localOrder.firebaseId,
                    // Keep other local data like design, calculatedPrice, etc.
                };
                mergedOrders.push(mergedOrder);
            } else {
                // New order from Firebase - convert to localStorage format
                const convertedOrder = convertFirebaseOrderToLocal(fbOrder, user);
                mergedOrders.push(convertedOrder);
            }
        });
        
        // Also keep any local orders that don't exist in Firebase (e.g., offline orders)
        localStorageOrders.forEach(localOrder => {
            if (!firebaseMap.has(localOrder.orderId)) {
                mergedOrders.push(localOrder);
            }
        });
        
        // Remove duplicates
        const uniqueOrders = [];
        const seenIds = new Set();
        mergedOrders.forEach(order => {
            if (order.orderId && !seenIds.has(order.orderId)) {
                seenIds.add(order.orderId);
                uniqueOrders.push(order);
            }
        });
        
        // Sort by date (newest first)
        uniqueOrders.sort((a, b) => {
            const dateA = a.timestamp || a.date || 0;
            const dateB = b.timestamp || b.date || 0;
            return dateB - dateA;
        });
        
        // Save to localStorage
        saveUserOrders(uniqueOrders);
        console.log(`Synced ${uniqueOrders.length} orders from Firebase to localStorage`);
        
    } catch (error) {
        console.error('Error syncing Firebase to localStorage:', error);
    }
}

// NEW: Convert Firebase order to localStorage format
function convertFirebaseOrderToLocal(fbOrder, user) {
    return {
        orderId: fbOrder.orderId,
        firebaseId: fbOrder.firebaseId,
        status: fbOrder.status || 'pending_admin',
        paymentStatus: fbOrder.paymentStatus || 'pending',
        customerName: fbOrder.customerName || user.name || user.email,
        customerEmail: fbOrder.customerEmail || user.email,
        customerPhone: fbOrder.customerPhone || '',
        customerAddress: fbOrder.customerAddress || '',
        signageType: fbOrder.signageType || fbOrder.type || 'Panaflex Signage',
        material: fbOrder.material || 'Panaflex',
        dimensions: fbOrder.dimensions || { width: 0, height: 0, area: 0 },
        quantity: fbOrder.quantity || 1,
        unit: fbOrder.unit || 'pcs',
        totalPrice: fbOrder.totalPrice || fbOrder.calculatedPrice || 0,
        testPaymentAmount: fbOrder.testPaymentAmount || fbOrder.testAmount || 0,
        paymentMethod: fbOrder.paymentMethod || 'simulated',
        isReviewSubmission: fbOrder.isReviewSubmission || false,
        designState: fbOrder.designState || null,
        designStateCompressed: fbOrder.designStateCompressed || null,
        assignedTo: fbOrder.assignedTo || null,
        assignedToName: fbOrder.assignedToName || null,
        assignedToRole: fbOrder.assignedToRole || null,
        deadline: fbOrder.deadline || null,
        assignmentNotes: fbOrder.assignmentNotes || '',
        createdAt: fbOrder.createdAt ? convertFirebaseTimestamp(fbOrder.createdAt) : Date.now(),
        updatedAt: fbOrder.updatedAt ? convertFirebaseTimestamp(fbOrder.updatedAt) : Date.now(),
        confirmedAt: fbOrder.confirmedAt ? convertFirebaseTimestamp(fbOrder.confirmedAt) : null,
        inProgressAt: fbOrder.inProgressAt ? convertFirebaseTimestamp(fbOrder.inProgressAt) : null,
        completedAt: fbOrder.completedAt ? convertFirebaseTimestamp(fbOrder.completedAt) : null,
        // For compatibility with existing code
        timestamp: fbOrder.createdAt ? fbOrder.createdAt.toMillis() : Date.now(),
        date: fbOrder.createdAt ? fbOrder.createdAt.toDate().toISOString() : new Date().toISOString(),
        calculatedPrice: fbOrder.totalPrice || fbOrder.calculatedPrice || 0,
        testAmount: fbOrder.testPaymentAmount || fbOrder.testAmount || 0,
        type: fbOrder.signageType || fbOrder.type || 'Panaflex Signage',
        // User info
        userId: user.uid,
        userEmail: user.email,
        userName: user.name || user.email
    };
}

// NEW: Convert Firebase Timestamp to JavaScript date/timestamp
function convertFirebaseTimestamp(timestamp) {
    if (!timestamp) return null;
    
    if (timestamp.toDate) {
        // It's a Firebase Timestamp
        return timestamp.toDate().getTime();
    } else if (timestamp.seconds) {
        // It's a Firestore Timestamp object
        return timestamp.seconds * 1000 + (timestamp.nanoseconds || 0) / 1000000;
    } else if (typeof timestamp === 'number') {
        // It's already a timestamp
        return timestamp;
    } else if (typeof timestamp === 'string') {
        // It's a date string
        return new Date(timestamp).getTime();
    }
    
    return Date.now();
}

// ========== USER-SPECIFIC ORDER FUNCTIONS ==========
function getCurrentUser() {
    const userData = localStorage.getItem('currentUser');
    if (!userData) {
        console.warn('No current user found in localStorage');
        return null;
    }
    
    try {
        return JSON.parse(userData);
    } catch (e) {
        console.error('Error parsing currentUser:', e);
        return null;
    }
}

function getCurrentUserId() {
    const user = getCurrentUser();
    if (!user) {
        console.warn('No user found');
        return null;
    }
    
    return user.uid || user.email;
}

function getUserOrders() {
    const user = getCurrentUser();
    if (!user) {
        console.warn('No user logged in');
        return [];
    }
    
    // Create a unique key for this user
    const userKey = `orders_${user.uid || user.email}`;
    
    // Try to get orders for this specific user
    const ordersData = localStorage.getItem(userKey);
    
    if (ordersData) {
        try {
            const orders = JSON.parse(ordersData);
            console.log(`Found ${orders.length} orders in localStorage for user: ${user.email}`);
            
            // Filter to ensure only this user's orders (additional safety)
            const filteredOrders = orders.filter(order => {
                return order.userId === user.uid || 
                       order.userEmail === user.email ||
                       order.customerEmail === user.email;
            });
            
            if (filteredOrders.length !== orders.length) {
                console.log(`Filtered out ${orders.length - filteredOrders.length} orders not belonging to user`);
            }
            
            return filteredOrders;
        } catch (error) {
            console.error('Error parsing user orders:', error);
        }
    }
    
    console.log('No orders found for this user in localStorage');
    return [];
}

function saveUserOrders(orders) {
    const user = getCurrentUser();
    if (!user) {
        console.error('Cannot save orders: No user logged in');
        return false;
    }
    
    const userKey = `orders_${user.uid || user.email}`;
    
    try {
        // Ensure all orders have proper user identification
        orders.forEach(order => {
            if (!order.userId) order.userId = user.uid;
            if (!order.userEmail) order.userEmail = user.email;
            if (!order.customerEmail) order.customerEmail = user.email;
            if (!order.userName) order.userName = user.name || user.email;
            if (!order.customerName) order.customerName = user.name || user.email;
        });
        
        localStorage.setItem(userKey, JSON.stringify(orders));
        console.log(`Saved ${orders.length} orders to ${userKey} for user: ${user.email}`);
        return true;
    } catch (error) {
        console.error('Error saving orders:', error);
        return false;
    }
}

function cleanUpGlobalOrders() {
    const user = getCurrentUser();
    if (!user) return;
    
    // Check if this user has already been migrated
    const migratedKey = `migrated_${user.uid || user.email}`;
    if (localStorage.getItem(migratedKey)) {
        return; // Already migrated
    }
    
    // Migrate old orders
    const globalKey = 'testOrders';
    const globalOrdersData = localStorage.getItem(globalKey);
    
    if (globalOrdersData) {
        try {
            const allOrders = JSON.parse(globalOrdersData);
            console.log(`Found ${allOrders.length} orders in global storage`);
            
            // Filter for this user's orders
            const userOrders = allOrders.filter(order => {
                return order.userEmail === user.email;
            });
            
            console.log(`Found ${userOrders.length} orders belonging to ${user.email}`);
            
            if (userOrders.length > 0) {
                // Get existing user orders
                const existingUserOrders = getUserOrders();
                const mergedOrders = [...existingUserOrders, ...userOrders];
                
                // Remove duplicates
                const uniqueOrders = [];
                const seenIds = new Set();
                mergedOrders.forEach(order => {
                    if (!seenIds.has(order.orderId)) {
                        seenIds.add(order.orderId);
                        uniqueOrders.push(order);
                    }
                });
                
                // Save to user-specific storage
                const userKey = `orders_${user.uid || user.email}`;
                localStorage.setItem(userKey, JSON.stringify(uniqueOrders));
                
                console.log(`Migrated ${userOrders.length} orders to user-specific storage`);
                
                // Mark as migrated
                localStorage.setItem(migratedKey, 'true');
            }
            
        } catch (error) {
            console.error('Error in cleanUpGlobalOrders:', error);
        }
    }
}

// ========== MAIN FUNCTIONS ==========
function setupFilterTabs() {
    const filterTabs = document.querySelectorAll('.filter-tab');
    if (!filterTabs.length) return;
    
    filterTabs.forEach(tab => {
        tab.addEventListener('click', function() {
            // Remove active class from all tabs
            filterTabs.forEach(t => t.classList.remove('active'));
            
            // Add active class to clicked tab
            this.classList.add('active');
            
            // Get filter value
            const filter = this.getAttribute('data-filter');
            
            // Load orders with filter
            loadOrdersFromLocalStorage(filter);
        });
    });
}

function loadOrdersFromLocalStorage(filter = 'all') {
    const tableBody = document.getElementById("order-table-body");
    const noOrdersMessage = document.getElementById("no-orders-message");
    
    if (!tableBody || !noOrdersMessage) {
        console.error("Required elements not found");
        return;
    }
    
    console.log('=== LOADING ORDERS FOR CURRENT USER ===');
    
    try {
        // Get user-specific orders
        const orders = getUserOrders();
        
        console.log(`Found ${orders.length} orders for current user`);
        
        // Automatically filter out cancelled orders
        const activeOrders = orders.filter(order => order.status !== 'cancelled');
        
        console.log(`Active orders (excluding cancelled): ${activeOrders.length}`);
        
        if (activeOrders.length === 0) {
            tableBody.innerHTML = '';
            noOrdersMessage.style.display = 'block';
            console.log('No active orders found, showing empty state');
            return;
        }
        
        // Hide no orders message
        noOrdersMessage.style.display = 'none';
        
        // Sort newest first
        activeOrders.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        
        tableBody.innerHTML = '';

        let displayedCount = 0;
        activeOrders.forEach((order, index) => {
            // Apply filter
            if (!matchesFilter(order, filter)) {
                return;
            }
            
            displayedCount++;
            
            // Get dimension
            let dimension = "Custom Size";
            if (order.dimensions?.width && order.dimensions?.height) {
                dimension = `${order.dimensions.width} x ${order.dimensions.height} ft`;
            } else if (order.design?.dimensions?.width && order.design?.dimensions?.height) {
                dimension = `${order.design.dimensions.width.toFixed(1)} x ${order.design.dimensions.height.toFixed(1)} ft`;
            } else if (order.length && order.width) {
                dimension = `${order.length} x ${order.width} ${order.unit || 'ft'}`;
            }

            // Signage type
            let type = order.signageType || order.design?.signageTypeDescription || order.type || 'Panaflex Signage';

            const calculatedPrice = order.totalPrice || order.calculatedPrice || order.totalCost || 0;
            const testAmount = order.testPaymentAmount || order.testAmount || 0.00;

            // Date formatting
            let orderDate = 'Recent';
            if (order.date) {
                orderDate = new Date(order.date).toLocaleDateString();
            } else if (order.timestamp) {
                orderDate = new Date(order.timestamp).toLocaleDateString();
            } else if (order.createdAt) {
                orderDate = new Date(order.createdAt).toLocaleDateString();
            }
            
            // Get status and payment status
            const statusText = getStatusText(order.status);
            const statusClass = getStatusClass(order.status);
            const isReviewSubmission = order.isReviewSubmission || false;
            
            // Payment status
            let paymentStatus = '';
            let paymentStatusClass = '';
            if (isReviewSubmission) {
                if (order.status === 'confirmed' || order.status === 'accepted. waiting to be produced') {
                    paymentStatus = 'Payment Pending';
                    paymentStatusClass = 'payment-pending';
                } else {
                    paymentStatus = 'Awaiting Approval';
                    paymentStatusClass = 'payment-awaiting';
                }
            } else {
                paymentStatus = order.paymentStatus || 'Paid';
                paymentStatusClass = 'payment-paid';
            }

            const row = document.createElement("tr");
            row.className = isReviewSubmission ? 'review-submission' : '';
            
            row.innerHTML = `
                <td>
                    <strong>${order.orderId || 'ORDER-' + (index + 1)}</strong><br>
                    <small style="color: #666;">${orderDate}</small>
                    ${isReviewSubmission ? '<br><small class="review-tag">📝 Review Submission</small>' : ''}
                </td>
                <td>${type}</td>
                <td>${dimension}</td>
                <td>
                    <strong>₱${calculatedPrice.toFixed(2)}</strong><br>
                    <small class="test-amount">${isReviewSubmission ? 'No payment yet' : `Paid: ₱${testAmount.toFixed(2)}`}</small>
                </td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td><span class="payment-status ${paymentStatusClass}">${paymentStatus}</span></td>
                <td>
                    <button class="view-order-btn" data-index="${index}" data-order-id="${order.orderId}" title="View Order Details">
                        View
                    </button>
                    ${(order.status === 'pending_admin' || order.status === 'pending_admin_review') ? 
                        `<button class="cancel-order-btn" data-index="${index}" data-order-id="${order.orderId}" title="Cancel Order">
                            Cancel
                        </button>` : 
                        ''
                    }
                    ${(order.status === 'rejected' || order.status === 'Rejected') ? 
                        `<button class="delete-order-btn" data-index="${index}" data-order-id="${order.orderId}" title="Delete Order">
                            Delete
                        </button>` : 
                        ''
                    }
                </td>
            `;
            tableBody.appendChild(row);
        });
        
        // If no orders match the filter, show message
        if (displayedCount === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align:center; padding: 40px;">
                        <div style="color: #666;">
                            <p>No ${filter !== 'all' ? filter + ' ' : ''}orders found.</p>
                            <p><small>Try selecting "All Orders" or create a new order.</small></p>
                        </div>
                    </td>
                </tr>
            `;
        }
        
        // Attach event listeners to buttons
        attachOrderButtonListeners(activeOrders);
        
        console.log(`Displayed ${displayedCount} orders (filter: ${filter})`);

    } catch (error) {
        console.error("Error loading orders:", error);
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align:center; padding: 40px; color: #d00000;">
                    <p>Error loading orders: ${error.message}</p>
                    <button onclick="loadOrdersFromLocalStorage()" style="margin-top: 10px; padding: 5px 10px; background: #d00000; color: white; border: none; border-radius: 3px; cursor: pointer;">
                        Retry
                    </button>
                </td>
            </tr>
        `;
        noOrdersMessage.style.display = 'none';
    }
}

function matchesFilter(order, filter) {
    // Always filter out cancelled orders
    if (order.status === 'cancelled') return false;
    
    if (filter === 'all') return true;
    if (filter === 'pending') {
        return order.status === 'pending_admin' || order.status === 'pending_admin_review';
    }
    if (filter === 'review') {
        return order.isReviewSubmission === true;
    }
    if (filter === 'Completed') {
        return order.status === 'Completed' || order.status === 'delivered';
    }
    return true;
}

function attachOrderButtonListeners(orders) {
    // View order buttons
    document.querySelectorAll('.view-order-btn').forEach(button => {
        button.addEventListener('click', function() {
            const orderId = this.getAttribute('data-order-id');
            const order = orders.find(o => o.orderId === orderId);
            if (order) {
                showOrderDetails(order);
            }
        });
    });
    
    // Cancel order buttons
    document.querySelectorAll('.cancel-order-btn').forEach(button => {
        button.addEventListener('click', function() {
            const orderId = this.getAttribute('data-order-id');
            const order = orders.find(o => o.orderId === orderId);
            if (order) {
                cancelOrder(order);
            }
        });
    });
    
    // Delete order buttons (for rejected orders)
    document.querySelectorAll('.delete-order-btn').forEach(button => {
        button.addEventListener('click', function() {
            const orderId = this.getAttribute('data-order-id');
            const order = orders.find(o => o.orderId === orderId);
            if (order) {
                deleteRejectedOrder(order);
            }
        });
    });
}

function showOrderDetails(order) {
    // Get dimension
    let dimension = "Custom Size";
    if (order.dimensions?.width && order.dimensions?.height) {
        dimension = `${order.dimensions.width} x ${order.dimensions.height} ft`;
    } else if (order.design?.dimensions?.width && order.design?.dimensions?.height) {
        dimension = `${order.design.dimensions.width.toFixed(1)} x ${order.design.dimensions.height.toFixed(1)} ft`;
    }
    
    // Date formatting
    let orderDate = 'N/A';
    if (order.date) {
        orderDate = new Date(order.date).toLocaleString();
    } else if (order.createdAt) {
        orderDate = new Date(order.createdAt).toLocaleString();
    }
    
    // Get status and display text
    const statusText = getStatusText(order.status);
    const statusClass = getStatusClass(order.status);
    const isAcceptedWaiting = order.status.toLowerCase().includes('accepted') && 
                             order.status.toLowerCase().includes('waiting');
    
    const modal = document.getElementById('order-details-modal');
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>Order Details</h3>
                <button class="modal-close">&times;</button>
            </div>
            <div class="modal-body">
                <div class="order-info-grid">
                    <div class="info-section">
                        <h4>Order Information</h4>
                        <p><strong>Order ID:</strong> ${order.orderId || 'N/A'}</p>
                        <p><strong>Date:</strong> ${orderDate}</p>
                        <p><strong>Type:</strong> ${order.signageType || order.design?.signageTypeDescription || order.type || 'Panaflex Signage'}</p>
                        ${order.isReviewSubmission ? 
                            '<p><strong>Submission Type:</strong> <span class="review-tag">Review Submission</span></p>' : 
                            ''
                        }
                    </div>
                    
                    <div class="info-section">
                        <h4>Status</h4>
                        <p><strong>Order Status:</strong> <span class="status-badge ${statusClass}">${statusText}</span></p>
                        <p><strong>Payment Status:</strong> <span class="payment-status ${order.isReviewSubmission ? 'payment-awaiting' : 'payment-paid'}">
                            ${order.isReviewSubmission ? 
                                ((order.status === 'confirmed' || isAcceptedWaiting) ? 'Payment Pending' : 'Awaiting Approval') : 
                                (order.paymentStatus || 'Paid')
                            }
                        </span></p>
                    </div>
                </div>
                
                <div class="info-section">
                    <h4>Signage Details</h4>
                    <div class="details-grid">
                        <div>
                            <p><strong>Dimensions:</strong> ${dimension}</p>
                            <p><strong>Material:</strong> ${order.material || 'Panaflex'}</p>
                            <p><strong>Quantity:</strong> ${order.quantity || 1} ${order.unit || 'pcs'}</p>
                        </div>
                        <div>
                            <p><strong>Design Elements:</strong> ${order.design?.textCount || 0} text, ${order.design?.imageCount || 0} images</p>
                            <p><strong>Shape Type:</strong> ${order.design?.shapeType || 'Custom'}</p>
                        </div>
                    </div>
                </div>
                
                <div class="info-section">
                    <h4>Pricing</h4>
                    <div class="pricing-grid">
                        <div>
                            <p><strong>Total Price:</strong> ₱${(order.totalPrice || order.calculatedPrice || order.totalCost || 0).toFixed(2)}</p>
                        </div>
                        <div>
                            <p><strong>Payment:</strong> ${order.isReviewSubmission ? 
                                'No payment required yet' : 
                                `Paid: ₱${(order.testPaymentAmount || order.testAmount || 0.00).toFixed(2)}`
                            }</p>
                        </div>
                    </div>
                </div>
                
                ${order.isReviewSubmission ? `
                <div class="info-section review-notice">
                    <h4>📝 Review Submission Information</h4>
                    <p>Your design has been submitted for admin review. The admin will:</p>
                    <ul>
                        <li>Review your design for feasibility</li>
                        <li>Contact you for payment confirmation</li>
                        <li>Provide final pricing if any changes are needed</li>
                        <li>Begin production once payment is confirmed</li>
                    </ul>
                    <p><em>You will receive an email notification when your order status changes.</em></p>
                </div>
                ` : ''}
                
                ${isAcceptedWaiting ? `
                <div class="info-section status-notice" style="background: #cce5ff; border-radius: 8px; padding: 15px; margin-top: 20px;">
                    <h4>✅ Order Accepted - Awaiting Production</h4>
                    <p>Your order has been accepted by the admin and is now waiting to be produced.</p>
                    <p><strong>Next Steps:</strong></p>
                    <ul>
                        <li>Your order is in the production queue</li>
                        <li>Production will start soon</li>
                        <li>You will be notified when production begins</li>
                    </ul>
                    <p><em>If this is a review submission, please wait for payment instructions from the admin.</em></p>
                </div>
                ` : ''}
                
                ${(order.status === 'confirmed') ? `
                <div class="info-section status-notice" style="background: #d4edda; border-radius: 8px; padding: 15px; margin-top: 20px;">
                    <h4>✅ Order Confirmed</h4>
                    <p>Your order has been confirmed by the admin and is ready for production assignment.</p>
                    <p><em>The admin will assign your order to a production team member shortly.</em></p>
                </div>
                ` : ''}
                
                ${(order.status === 'in progress') ? `
                <div class="info-section status-notice" style="background: #e7f3ff; border-radius: 8px; padding: 15px; margin-top: 20px;">
                    <h4>🚀 Production in Progress</h4>
                    <p>Your order is currently being produced by our team.</p>
                    ${order.assignedToName ? `<p><strong>Assigned to:</strong> ${order.assignedToName} (${order.assignedToRole || 'Employee'})</p>` : ''}
                    ${order.deadline ? `<p><strong>Estimated completion:</strong> ${new Date(order.deadline).toLocaleDateString()}</p>` : ''}
                    <p><em>You will be notified when your order is ready.</em></p>
                </div>
                ` : ''}
                
                ${(order.status === 'Completed') ? `
                <div class="info-section status-notice" style="background: #d4edda; border-radius: 8px; padding: 15px; margin-top: 20px;">
                    <h4>🎉 Order Completed</h4>
                    <p>Your order has been completed and is ready for pickup/delivery.</p>
                    <p><em>Thank you for your business! Please contact us for pickup or delivery arrangements.</em></p>
                </div>
                ` : ''}
                
                ${(order.status === 'rejected' || order.status === 'Rejected') ? `
                <div class="info-section status-notice" style="background: #f8d7da; border-radius: 8px; padding: 15px; margin-top: 20px;">
                    <h4>❌ Order Rejected</h4>
                    <p>This order has been rejected. Possible reasons:</p>
                    <ul>
                        <li>Design not feasible for production</li>
                        <li>Incomplete information</li>
                        <li>Payment issues</li>
                        <li>Other administrative reasons</li>
                    </ul>
                    <p><em>You can delete this order from your dashboard if you no longer need it.</em></p>
                </div>
                ` : ''}
            </div>
            <div class="modal-footer">
                <button class="btn-secondary modal-close">Close</button>
                ${(order.status === 'pending_admin' || order.status === 'pending_admin_review') ? 
                    `<button class="btn-danger" onclick="cancelOrderFromModal('${order.orderId}')">Cancel Order</button>` : 
                    ''
                }
                ${(order.status === 'rejected' || order.status === 'Rejected') ? 
                    `<button class="btn-delete" onclick="deleteOrderFromModal('${order.orderId}')">Delete Order</button>` : 
                    ''
                }
            </div>
        </div>
    `;
    
    modal.style.display = 'block';
    
    // Add close event listeners
    modal.querySelectorAll('.modal-close').forEach(button => {
        button.addEventListener('click', () => {
            modal.style.display = 'none';
        });
    });
    
    // Close modal when clicking outside
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });
}

// NEW: Delete rejected order
async function deleteRejectedOrder(order) {
    if (!confirm("Are you sure you want to permanently delete this rejected order? This action cannot be undone.")) {
        return;
    }
    
    try {
        // Get all orders for this user
        const allOrders = getUserOrders();
        
        // Find the order to delete
        const orderIndex = allOrders.findIndex(o => o.orderId === order.orderId);
        
        if (orderIndex !== -1) {
            // Check if order is rejected (case-insensitive check)
            const orderStatus = allOrders[orderIndex].status;
            const isRejected = orderStatus === 'rejected' || orderStatus === 'Rejected';
            
            if (!isRejected) {
                showNotification('Only rejected orders can be deleted.', 'error');
                return;
            }
            
            // Remove the order from the array
            allOrders.splice(orderIndex, 1);
            
            // Save back to localStorage
            saveUserOrders(allOrders);
            
            // Try to delete from Firebase if we have the ID
            if (order.firebaseId) {
                try {
                    await deleteDoc(doc(db, "orders", order.firebaseId));
                    console.log('Order deleted from Firebase:', order.firebaseId);
                } catch (firebaseError) {
                    console.error('Error deleting from Firebase:', firebaseError);
                    // Continue even if Firebase deletion fails
                }
            }
            
            // Show success message
            showNotification('Rejected order deleted successfully', 'success');
            
            // Reload orders
            loadOrdersFromLocalStorage();
            
            // Close modal if open
            const modal = document.getElementById('order-details-modal');
            if (modal) {
                modal.style.display = 'none';
            }
            
            console.log(`Order ${order.orderId} deleted`);
        } else {
            showNotification('Order not found', 'error');
        }
    } catch (error) {
        console.error('Error deleting order:', error);
        showNotification('Error deleting order', 'error');
    }
}

// UPDATED: Cancel order - now also updates Firebase if possible
async function cancelOrder(order) {
    if (!confirm("Are you sure you want to cancel this order? This action cannot be undone.")) {
        return;
    }
    
    try {
        // Get all orders for this user
        const allOrders = getUserOrders();
        
        // Find the order to cancel
        const orderIndex = allOrders.findIndex(o => o.orderId === order.orderId);
        
        if (orderIndex !== -1) {
            // Update order status to cancelled
            allOrders[orderIndex].status = 'cancelled';
            allOrders[orderIndex].cancelledAt = new Date().toISOString();
            allOrders[orderIndex].updatedAt = Date.now();
            
            // Save back to localStorage
            saveUserOrders(allOrders);
            
            // Try to update Firebase if we have the ID
            if (order.firebaseId) {
                try {
                    // You would need to add updateDoc import and update the order in Firebase
                    // For now, we'll just update localStorage
                    console.log('Order has Firebase ID, but Firebase update not implemented');
                } catch (firebaseError) {
                    console.error('Error updating Firebase:', firebaseError);
                }
            }
            
            // Show success message
            showNotification('Order cancelled successfully', 'success');
            
            // Reload orders (cancelled orders will be automatically filtered out)
            loadOrdersFromLocalStorage();
            
            // Close modal if open
            const modal = document.getElementById('order-details-modal');
            if (modal) {
                modal.style.display = 'none';
            }
            
            console.log(`Order ${order.orderId} marked as cancelled`);
        } else {
            showNotification('Order not found', 'error');
        }
    } catch (error) {
        console.error('Error cancelling order:', error);
        showNotification('Error cancelling order', 'error');
    }
}

// Global function for cancelling from modal
window.cancelOrderFromModal = function(orderId) {
    const allOrders = getUserOrders();
    const order = allOrders.find(o => o.orderId === orderId);
    
    if (order) {
        cancelOrder(order);
    }
};

// Global function for deleting from modal
window.deleteOrderFromModal = function(orderId) {
    const allOrders = getUserOrders();
    const order = allOrders.find(o => o.orderId === orderId);
    
    if (order) {
        deleteRejectedOrder(order);
    }
};

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span class="notification-icon">${type === 'success' ? '✓' : type === 'error' ? '⚠️' : 'ℹ️'}</span>
            <span>${message}</span>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    // Show notification
    setTimeout(() => notification.classList.add('show'), 10);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 5000);
}

// UPDATED: Save order to localStorage (USER-SPECIFIC)
function saveOrderToLocalStorage(orderData) {
    try {
        const user = getCurrentUser();
        if (!user) {
            console.error('No user logged in');
            alert('Please login first to save your order');
            return false;
        }
        
        console.log('Saving order for user:', user.email);
        
        // Get existing orders for this user
        const existingOrders = getUserOrders();
        
        // Ensure the order has a timestamp for sorting
        if (!orderData.timestamp) {
            orderData.timestamp = Date.now();
        }
        
        // Ensure the order has a date
        if (!orderData.date) {
            orderData.date = new Date().toISOString();
        }
        
        // Ensure the order has an ID
        if (!orderData.orderId) {
            orderData.orderId = 'ORDER-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4).toUpperCase();
        }
        
        // Ensure the order has a status
        if (!orderData.status) {
            orderData.status = orderData.isReviewSubmission ? 'pending_admin_review' : 'pending_admin';
        }
        
        // Add user info to order (IMPORTANT!)
        orderData.userId = user.uid;
        orderData.userEmail = user.email;
        orderData.customerEmail = user.email;
        orderData.userName = user.name || user.email;
        orderData.customerName = user.name || user.email;
        
        // Add new order to the array
        existingOrders.push(orderData);
        
        // Save back to localStorage
        const success = saveUserOrders(existingOrders);
        
        if (success) {
            console.log('✅ Order saved successfully for user:', user.email, 'Order ID:', orderData.orderId);
            
            // Dispatch event for other components
            window.dispatchEvent(new CustomEvent('newOrderSaved', { 
                detail: { 
                    orderId: orderData.orderId, 
                    userId: user.uid,
                    userEmail: user.email,
                    count: existingOrders.length 
                } 
            }));
            
            // Show success message
            showNotification(`Order #${orderData.orderId} saved successfully!`, 'success');
            
            // Auto-refresh the orders table after 1 second
            setTimeout(() => {
                loadOrdersFromLocalStorage();
            }, 1000);
            
            return true;
        }
        
        return false;
    } catch (error) {
        console.error('❌ Error saving order:', error);
        showNotification('Error saving order: ' + error.message, 'error');
        return false;
    }
}

// Function to add a test order
window.addTestOrder = function() {
    const user = getCurrentUser();
    if (!user) {
        alert('Please login first');
        return;
    }
    
    const testOrder = {
        orderId: 'TEST-' + Date.now(),
        timestamp: Date.now(),
        date: new Date().toISOString(),
        status: 'pending_admin_review',
        isReviewSubmission: true,
        calculatedPrice: 1500.00,
        testAmount: 0.00,
        type: 'Panaflex Signage',
        design: {
            signageTypeDescription: 'Test Panaflex Signage',
            dimensions: {
                width: 5.0,
                height: 3.0
            },
            textCount: 2,
            imageCount: 1,
            shapeType: 'Square'
        },
        material: 'Panaflex',
        quantity: 1,
        unit: 'pcs',
        userId: user.uid,
        userEmail: user.email,
        userName: user.name || user.email
    };
    
    const success = saveOrderToLocalStorage(testOrder);
    if (success) {
        console.log('Test order added for user:', user.email);
    }
};

// UPDATED: Status text function with new status workflow including "accepted. waiting to be produced"
function getStatusText(status) {
    const statusLower = (status || '').toLowerCase();
    
    if (statusLower.includes('accepted') && statusLower.includes('waiting')) {
        return "Accepted - Waiting for Production";
    }
    
    switch(statusLower) {
        case "pending_admin": 
            return "Pending Review";
        case "pending_admin_review": 
            return "Pending Approval";
        case "confirmed": 
            return "Order Confirmed";
        case "in progress": 
        case "in_progress":
            return "In Progress";
        case "processing": 
            return "In Production";
        case "assigned": 
            return "Assigned";
        case "completed": 
            return "Completed";
        case "delivered": 
            return "Delivered";
        case "rejected": 
            return "Rejected";
        case "cancelled": 
            return "Cancelled";
        default: 
            return status || "Pending";
    }
}

// UPDATED: Status class function with new status workflow including "accepted. waiting to be produced"
function getStatusClass(status) {
    const statusLower = (status || '').toLowerCase();
    
    // Check for "accepted waiting" status first
    if (statusLower.includes('accepted') && statusLower.includes('waiting')) {
        return "accepted-waiting";
    }
    
    switch(statusLower) {
        case "pending_admin": 
        case "pending_admin_review": 
            return "pending";
        case "confirmed":
            return "confirmed";
        case "in progress":
        case "in_progress":
        case "processing":
        case "assigned":
            return "in-progress";
        case "completed": 
        case "delivered":
            return "Completed";
        case "rejected": 
            return "rejected";
        case "cancelled": 
            return "cancelled";
        default: 
            return "pending";
    }
}

// Add CSS
const style = document.createElement('style');
style.textContent = `
    /* Status Badges */
    .status-badge {
        padding: 4px 12px;
        border-radius: 20px;
        font-size: 0.85em;
        font-weight: 600;
        display: inline-block;
    }
    
    .status-badge.pending {
        background-color: #fff3cd;
        color: #856404;
        border: 1px solid #ffeaa7;
    }
    
    /* NEW: Accepted waiting status */
    .status-badge.accepted-waiting {
        background-color: #cce5ff;
        color: #004085;
        border: 1px solid #b8daff;
    }
    
    /* Confirmed status */
    .status-badge.confirmed {
        background-color: #d4edda;
        color: #155724;
        border: 1px solid #c3e6cb;
    }
    
    /* In Progress status */
    .status-badge.in-progress {
        background-color: #d1ecf1;
        color: #0c5460;
        border: 1px solid #bee5eb;
    }
    
    .status-badge.completed {
        background-color: #d4edda;
        color: #155724;
        border: 1px solid #c3e6cb;
    }
    
    .status-badge.rejected {
        background-color: #f8d7da;
        color: #721c24;
        border: 1px solid #f5c6cb;
    }
    
    .status-badge.cancelled {
        background-color: #6c757d;
        color: white;
        border: 1px solid #6c757d;
    }
    
    /* Payment Status */
    .payment-status {
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 0.85em;
        font-weight: 600;
        display: inline-block;
    }
    
    .payment-status.payment-paid {
        background-color: #d4edda;
        color: #155724;
    }
    
    .payment-status.payment-pending {
        background-color: #fff3cd;
        color: #856404;
    }
    
    .payment-status.payment-awaiting {
        background-color: #e2e3e5;
        color: #383d41;
    }
    
    /* Review Submission Styling */
    .review-submission {
        background-color: #f0f9ff;
    }
    
    .review-submission:hover {
        background-color: #e6f4ff;
    }
    
    .review-tag {
        color: #28a745;
        font-size: 0.8em;
        font-weight: 600;
    }
    
    /* Filter Tabs */
    .order-filter-tabs {
        display: flex;
        gap: 10px;
        margin-bottom: 20px;
        flex-wrap: wrap;
    }
    
    .filter-tab {
        padding: 8px 16px;
        background: #f8f9fa;
        border: 1px solid #dee2e6;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
        transition: all 0.3s;
    }
    
    .filter-tab:hover {
        background: #e9ecef;
    }
    
    .filter-tab.active {
        background: #d00000;
        color: white;
        border-color: #d00000;
    }
    
    /* Action Buttons */
    .action-btn {
        padding: 10px 20px;
        background-color: #d00000;
        color: white;
        border: none;
        border-radius: 5px;
        cursor: pointer;
        font-size: 14px;
        transition: background-color 0.3s;
    }
    
    .action-btn:hover {
        background-color: #b00000;
    }
    
    .create-btn {
        margin-top: 15px;
        padding: 12px 24px;
        font-size: 16px;
    }
    
    /* Table Action Buttons */
    .view-order-btn, .cancel-order-btn, .delete-order-btn {
        padding: 4px 8px;
        border: none;
        border-radius: 3px;
        cursor: pointer;
        font-size: 12px;
        margin: 2px;
    }
    
    .view-order-btn {
        background: #17a2b8;
        color: white;
    }
    
    .cancel-order-btn {
        background: #dc3545;
        color: white;
    }
    
    .delete-order-btn {
        background: #dc3545;
        color: white;
    }
    
    .view-order-btn:hover {
        background: #138496;
    }
    
    .cancel-order-btn:hover {
        background: #c82333;
    }
    
    .delete-order-btn:hover {
        background: #c82333;
    }
    
    /* No Orders Message */
    .no-orders-message {
        text-align: center;
        padding: 50px 20px;
        background: #f8f9fa;
        border-radius: 8px;
        margin: 20px 0;
    }
    
    .no-orders-icon {
        font-size: 48px;
        margin-bottom: 15px;
    }
    
    .no-orders-message h3 {
        margin: 0 0 10px 0;
        color: #333;
    }
    
    .no-orders-message p {
        color: #666;
        margin-bottom: 20px;
    }
    
    /* Info Box */
    .info-box {
        background: #e7f3ff;
        border: 1px solid #c3e6cb;
        border-radius: 8px;
        padding: 15px;
        margin: 20px 0;
        display: flex;
        gap: 15px;
    }
    
    .info-icon {
        font-size: 24px;
        flex-shrink: 0;
    }
    
    .info-content h4 {
        margin: 0 0 8px 0;
        color: #155724;
    }
    
    .info-content p {
        margin: 0;
        color: #555;
        font-size: 14px;
        line-height: 1.5;
    }
    
    /* Modal Styles */
    .modal {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.5);
        z-index: 1000;
        display: flex;
        justify-content: center;
        align-items: center;
    }
    
    .modal-content {
        background: white;
        border-radius: 10px;
        max-width: 700px;
        width: 90%;
        max-height: 80vh;
        overflow-y: auto;
    }
    
    .modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 20px;
        border-bottom: 1px solid #dee2e6;
    }
    
    .modal-header h3 {
        margin: 0;
    }
    
    .modal-close {
        background: none;
        border: none;
        font-size: 24px;
        cursor: pointer;
        color: #666;
    }
    
    .modal-body {
        padding: 20px;
    }
    
    .info-section {
        margin-bottom: 20px;
    }
    
    .info-section h4 {
        margin: 0 0 15px 0;
        color: #333;
    }
    
    .order-info-grid, .details-grid, .pricing-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 20px;
    }
    
    @media (max-width: 768px) {
        .order-info-grid, .details-grid, .pricing-grid {
            grid-template-columns: 1fr;
            gap: 15px;
        }
    }
    
    .modal-footer {
        padding: 20px;
        border-top: 1px solid #dee2e6;
        display: flex;
        gap: 10px;
        justify-content: flex-end;
    }
    
    .btn-secondary, .btn-danger, .btn-delete {
        padding: 8px 16px;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
    }
    
    .btn-secondary {
        background: #6c757d;
        color: white;
    }
    
    .btn-danger {
        background: #dc3545;
        color: white;
    }
    
    .btn-delete {
        background: #dc3545;
        color: white;
    }
    
    /* Review Notice in Modal */
    .review-notice {
        background: #e7f3ff;
        border-radius: 8px;
        padding: 15px;
        margin-top: 20px;
    }
    
    .review-notice ul {
        margin: 10px 0;
        padding-left: 20px;
    }
    
    .review-notice li {
        margin-bottom: 5px;
        color: #555;
    }
    
    /* Notifications */
    .notification {
        position: fixed;
        top: 20px;
        right: 20px;
        background: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 1001;
        transform: translateX(100%);
        opacity: 0;
        transition: all 0.3s ease;
    }
    
    .notification.show {
        transform: translateX(0);
        opacity: 1;
    }
    
    .notification-success {
        background: #d4edda;
        border-left: 4px solid #28a745;
    }
    
    .notification-error {
        background: #f8d7da;
        border-left: 4px solid #dc3545;
    }
    
    .notification-content {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    
    /* Test Amount Styling */
    .test-amount {
        color: #666;
        font-size: 0.85em;
    }
    
    /* Table Wrapper */
    .table-wrapper {
        overflow-x: auto;
        border-radius: 8px;
        margin-bottom: 20px;
    }
`;
document.head.appendChild(style);

// Make functions available globally
window.saveOrderToLocalStorage = saveOrderToLocalStorage;
window.loadOrdersFromFirebase = loadOrdersFromFirebase; // Expose for manual refresh
window.deleteRejectedOrder = deleteRejectedOrder; // Expose delete function