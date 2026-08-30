export const statsData = [
  {
    label: "Today Earning",
    value: "$95000.45",
    subtitle: "+8.56% from yesterday",
    color: "bg-[#FF9F43]",
    textColor: "text-white",
  },
  {
    label: "Total Products",
    value: "10,000+",
    subtitle: "+1.3% from last week",
    color: "bg-[#092C4C]",
    textColor: "text-white",
  },
  {
    label: "No of Purchased",
    value: "800+",
    subtitle: "+4.2% from last month",
    color: "bg-white",
    textColor: "text-[#212b36]",
  },
];

export const bestSellers = [
  { id: 1, name: "Range Rover", category: "SUV", quantity: 544, img: "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=60&h=40&fit=crop&auto=format" },
  { id: 2, name: "Audi Q8", category: "SUV", quantity: 3164, img: "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=60&h=40&fit=crop&auto=format" },
  { id: 3, name: "Blue Nissan", category: "Sedan", quantity: 3679, img: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=60&h=40&fit=crop&auto=format" },
  { id: 4, name: "Toyota Corolla", category: "Sedan", quantity: 4170, img: "https://images.unsplash.com/photo-1550355291-bbee04a92027?w=60&h=40&fit=crop&auto=format" },
  { id: 5, name: "Contact Car", category: "Compact", quantity: 5643, img: "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=60&h=40&fit=crop&auto=format" },
];

export const recentTransactions = [
  {
    id: "T-001",
    name: "Range Rover",
    img: "",
    orderId: "#INV-000001\nMDGH7T5",
    payment: "Mastercard",
    paymentLast4: "1234",
    status: "Completed",
    amount: "$3500.00",
    date: "27 Jan 2026, 11:30 AM",
  },
  {
    id: "T-002",
    name: "Audi Q8",
    img: "",
    orderId: "#INV-000002\nMDGH7T6",
    payment: "Visa",
    paymentLast4: "5678",
    status: "Completed",
    amount: "$908.00",
    date: "27 Jan 2026, 12:15 PM",
  },
  {
    id: "T-003",
    name: "Toyota Corolla",
    img: "",
    orderId: "#INV-000003\nMDGH7T7",
    payment: "PayPal",
    paymentLast4: "",
    status: "Pending",
    amount: "$235.33",
    date: "27 Jan 2026, 01:00 PM",
  },
  {
    id: "T-004",
    name: "Toyota Corolla",
    img: "",
    orderId: "#INV-000004\nMDGH7T8",
    payment: "Stripe",
    paymentLast4: "9012",
    status: "Pending",
    amount: "$3258.00",
    date: "27 Jan 2026, 01:45 PM",
  },
  {
    id: "T-005",
    name: "Range Rover",
    img: "",
    orderId: "#INV-000005\nMDGH7T9",
    payment: "Mastercard",
    paymentLast4: "3456",
    status: "Completed",
    amount: "$3276.00",
    date: "27 Jan 2026, 02:30 PM",
  },
];

export const salesAnalyticsData = [
  { month: "Jan", value: 4.2 },
  { month: "Feb", value: 5.8 },
  { month: "Mar", value: 3.9 },
  { month: "Apr", value: 6.5 },
  { month: "May", value: 7.2 },
  { month: "Jun", value: 5.1 },
  { month: "Jul", value: 8.4 },
  { month: "Aug", value: 6.8 },
  { month: "Sep", value: 7.9 },
  { month: "Oct", value: 5.5 },
  { month: "Nov", value: 8.1 },
  { month: "Dec", value: 9.3 },
];

export const salesByCountryData = [
  { country: "United States", percentage: 58, sales: 5000 },
  { country: "United Kingdom", percentage: 21, sales: 1800 },
  { country: "Germany", percentage: 13, sales: 1100 },
  { country: "India", percentage: 8, sales: 700 },
];

export const revenueExpenseData = [
  { month: "Jan", revenue: 42, expense: 28 },
  { month: "Feb", revenue: 55, expense: 32 },
  { month: "Mar", revenue: 38, expense: 26 },
  { month: "Apr", revenue: 61, expense: 35 },
  { month: "May", revenue: 68, expense: 40 },
  { month: "Jun", revenue: 50, expense: 30 },
];

export const orderStatusData = [
  { name: "Completed", value: 62, color: "#28c76f" },
  { name: "Pending", value: 24, color: "#ff9900" },
  { name: "Cancelled", value: 14, color: "#ea5455" },
];

export const inventoryByCategoryData = [
  { category: "SUV", stock: 320 },
  { category: "Sedan", stock: 480 },
  { category: "Compact", stock: 210 },
  { category: "Luxury", stock: 95 },
  { category: "Electric", stock: 150 },
];

export const employeeAttendanceData = [
  { day: "Mon", present: 92, absent: 8 },
  { day: "Tue", present: 88, absent: 12 },
  { day: "Wed", present: 95, absent: 5 },
  { day: "Thu", present: 90, absent: 10 },
  { day: "Fri", present: 84, absent: 16 },
  { day: "Sat", present: 70, absent: 30 },
];

export const sidebarMenu = [
  {
    section: "Main",
    items: [
      { label: "Dashboard", icon: "grid", active: true },
      { label: "AI Leads & Automation", icon: "robot" },
      { label: "Super Admin", icon: "user-edit" },
    ],
  },
  {
    section: "Inventory",
    items: [
      { label: "Products", icon: "box" },
      { label: "Create Product", icon: "table-plus" },
      { label: "Expired Products", icon: "progress-alert" },
      { label: "Low Stocks", icon: "trending-up" },
      { label: "Category", icon: "list" },
      { label: "Sub Category", icon: "carousel" },
      { label: "Brands", icon: "triangles" },
      { label: "Units", icon: "brand-unity" },
      { label: "Variant Attributes", icon: "checklist" },
      { label: "Warranties", icon: "certificate" },
      { label: "Print Barcode", icon: "barcode" },
      { label: "Print QR Code", icon: "qrcode" },
    ],
  },
  {
    section: "Stock",
    items: [
      { label: "Manage Stock", icon: "stack" },
      { label: "Stock Adjustment", icon: "stairs-up" },
      { label: "Stock Transfer", icon: "stack-pop" },
    ],
  },
  {
    section: "Sales",
    items: [
      { label: "Sales", icon: "shopping-cart", hasArrow: true },
      { label: "Invoices", icon: "file-invoice" },
      { label: "Sales Return", icon: "receipt" },
      { label: "Quotation", icon: "files" },
      { label: "POS", icon: "device-laptop" },
    ],
  },
  {
    section: "Finance & Accounts",
    items: [
      { label: "Dashboard", icon: "chart-bar" },
      { label: "Income", icon: "moneybag" },
      { label: "Give A/c (AP)", icon: "building-bank" },
      { label: "Money Transfer", icon: "currency-dollar" },
      { label: "Balance Sheet", icon: "file-dollar" },
      { label: "Trial Balance", icon: "chart-pie" },
      { label: "Cost Center", icon: "businessplan" },
      { label: "Account Summary", icon: "report" },
    ],
  },
  {
    section: "People",
    items: [
      { label: "Customers", icon: "users-group" },
      { label: "Office", icon: "user-up" },
      { label: "Suppliers", icon: "user-dollar" },
      { label: "Stores", icon: "home-bolt" },
      { label: "Warehouse", icon: "archive" },
    ],
  },
  {
    section: "HRM",
    items: [
      { label: "Employees", icon: "user" },
      { label: "Departments", icon: "git-merge" },
      { label: "Designation", icon: "arrows-shuffle" },
      { label: "Shift", icon: "user-cog" },
      { label: "Attendance", icon: "calendar" },
      { label: "Leaves", icon: "calendar-share" },
      { label: "Payroll", icon: "file-dollar" },
      { label: "Holiday", icon: "calendar" },
    ],
  },
  {
    section: "Reports",
    items: [
      { label: "Sales Report", icon: "report" },
      { label: "Purchase Report", icon: "report-analytics" },
      { label: "Inventory Report", icon: "report-search" },
      { label: "Invoice Report", icon: "file-invoice" },
      { label: "Supplier Report", icon: "report" },
      { label: "Customer Report", icon: "report" },
      { label: "Product Report", icon: "report" },
      { label: "Expense Report", icon: "report" },
      { label: "Income Report", icon: "report" },
      { label: "Tax Report", icon: "file-percent" },
      { label: "Profit & Loss", icon: "chart-ppf" },
      { label: "Annual Report", icon: "report" },
    ],
  },
];
