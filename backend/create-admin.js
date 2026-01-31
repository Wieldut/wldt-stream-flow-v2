const mongoose = require('mongoose');
const User = require('./src/models/User');

mongoose.connect('mongodb://localhost:27017/wldt_stream_flow')
.then(async () => {
  console.log('✅ MongoDB Connected');
  
  const exists = await User.findOne({ email: 'admin@wldt.com' });
  if (!exists) {
    const admin = new User({
      username: 'admin',
      email: 'admin@wldt.com',
      password: 'admin123',
      role: 'admin'
    });
    await admin.save();
    console.log('✅ Admin user created successfully');
  } else {
    console.log('ℹ️  Admin user already exists');
  }
  
  process.exit(0);
})
.catch(err => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
