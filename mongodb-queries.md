# MongoDB Database Operations Guide

## 🗄️ **Where Your Data is Stored**

### **Database:** `user_actions`
### **Collection:** `useractions`
### **Connection:** `mongodb://localhost:27017/user_actions`

---

## 📊 **Data Structure in MongoDB**

Each time you click "Export TXT" in the Chrome extension, this data gets stored:

```javascript
{
  _id: ObjectId("64f8a1b2c3d4e5f6a7b8c9d0"),  // Auto-generated MongoDB ID
  sessionId: "session_1693824000000_abc123def",  // Unique session identifier
  url: "https://example.com/page",               // The page you were recording
  transcript: "1. Clicked on button...\n\n2. Typed hello...",  // Clean transcript text
  actions: [                                     // Individual actions array
    { number: 1, text: "Clicked on button (ID: submit)" },
    { number: 2, text: "Typed \"hello\" in input field" },
    { number: 3, text: "Navigated to https://example.com/page2" }
  ],
  totalActions: 3,                              // Count of actions
  jsonData: { /* Full JSON log with all metadata */ },  // Complete raw data
  createdAt: "2025-09-04T10:30:00.000Z",        // When first created
  updatedAt: "2025-09-04T10:30:00.000Z"         // When last updated
}
```

---

## 🔍 **MongoDB Commands to View Your Data**

### **1. Connect to MongoDB:**
```bash
mongosh
use user_actions
```

### **2. View All Records:**
```javascript
db.useractions.find().pretty()
```

### **3. Count Total Records:**
```javascript
db.useractions.countDocuments()
```

### **4. Find by Session ID:**
```javascript
db.useractions.findOne({ sessionId: "session_1693824000000_abc123def" })
```

### **5. Find by URL:**
```javascript
db.useractions.find({ url: "https://example.com" })
```

### **6. Get Recent Records:**
```javascript
db.useractions.find().sort({ createdAt: -1 }).limit(5)
```

### **7. Search Actions by Text:**
```javascript
db.useractions.find({ "actions.text": { $regex: "clicked", $options: "i" } })
```

### **8. Get Statistics:**
```javascript
db.useractions.aggregate([
  { $group: { 
    _id: null, 
    totalSessions: { $sum: 1 },
    totalActions: { $sum: "$totalActions" },
    avgActionsPerSession: { $avg: "$totalActions" }
  }}
])
```

---

## 🚀 **How to Run the Demo Script**

```bash
# Install dependencies (if not already done)
npm install

# Run the demo script to see your database
node mongodb-demo.js
```

This will show you:
- All existing records
- Database statistics
- Collection details
- Indexes

---

## 📍 **Exact Storage Location**

### **Local MongoDB:**
- **Path:** `/usr/local/var/mongodb/` (macOS) or `C:\data\db\` (Windows)
- **Database:** `user_actions`
- **Collection:** `useractions`

### **MongoDB Atlas (Cloud):**
- **Cluster:** Your cluster name
- **Database:** `user_actions`
- **Collection:** `useractions`

---

## 🔄 **When Data Gets Stored**

Data is automatically stored in MongoDB when:
1. You click "Export TXT" in the Chrome extension popup
2. The extension sends a POST request to `http://localhost:3000/api/actions`
3. The server processes the data and saves it to MongoDB
4. You get a success message with the session ID

---

## 🛠️ **API Endpoints**

- **POST** `/api/actions` - Store new user action data
- **GET** `/api/actions` - Get all stored actions (paginated)
- **GET** `/api/actions/:sessionId` - Get specific session
- **GET** `/health` - Check server and database status

---

## 📱 **View Your Data in MongoDB Compass**

1. Download MongoDB Compass
2. Connect to `mongodb://localhost:27017`
3. Navigate to `user_actions` database
4. Open `useractions` collection
5. Browse your recorded sessions!
