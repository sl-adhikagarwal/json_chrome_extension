/**
 * MongoDB Demo Script - Shows exactly where data is stored
 * Run this to see your database operations in action
 */

const mongoose = require('mongoose');

// Connect to MongoDB (same as server.js)
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/user_actions';
mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

// Define the same schema as server.js
const userActionSchema = new mongoose.Schema({
  sessionId: { type: String, required: true, index: true },
  url: { type: String, required: true },
  transcript: { type: String, required: true },
  actions: [{
    number: { type: Number, required: true },
    text: { type: String, required: true }
  }],
  totalActions: { type: Number, required: true },
  jsonData: { type: mongoose.Schema.Types.Mixed },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const UserAction = mongoose.model('UserAction', userActionSchema);

async function demonstrateDatabaseOperations() {
  try {
    console.log('🔗 Connected to MongoDB:', MONGODB_URI);
    console.log('📊 Database:', mongoose.connection.db.databaseName);
    console.log('📋 Collection: useractions\n');

    // 1. Show all existing records
    console.log('📝 EXISTING RECORDS:');
    const allRecords = await UserAction.find().sort({ createdAt: -1 });
    console.log(`Found ${allRecords.length} records:\n`);
    
    allRecords.forEach((record, index) => {
      console.log(`${index + 1}. Session ID: ${record.sessionId}`);
      console.log(`   URL: ${record.url}`);
      console.log(`   Total Actions: ${record.totalActions}`);
      console.log(`   Created: ${record.createdAt}`);
      console.log(`   Actions Preview: ${record.actions.slice(0, 2).map(a => a.text).join(', ')}...`);
      console.log('');
    });

    // 2. Show database statistics
    console.log('📈 DATABASE STATISTICS:');
    const stats = await mongoose.connection.db.stats();
    console.log(`Database Size: ${(stats.dataSize / 1024).toFixed(2)} KB`);
    console.log(`Collections: ${stats.collections}`);
    console.log(`Documents: ${stats.objects}\n`);

    // 3. Show collection details
    console.log('🗂️  COLLECTION DETAILS:');
    const collections = await mongoose.connection.db.listCollections().toArray();
    collections.forEach(collection => {
      console.log(`Collection: ${collection.name}`);
      console.log(`Type: ${collection.type}`);
    });

    // 4. Show indexes
    console.log('\n🔍 INDEXES:');
    const indexes = await UserAction.collection.getIndexes();
    console.log(JSON.stringify(indexes, null, 2));

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    mongoose.connection.close();
  }
}

// Run the demonstration
demonstrateDatabaseOperations();
