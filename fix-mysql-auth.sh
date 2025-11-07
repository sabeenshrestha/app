#!/bin/bash

echo "🔧 Fixing MySQL authentication for photo app..."

# Check if sabeen-mysql container is running
if ! docker ps | grep -q sabeen-mysql; then
    echo "❌ sabeen-mysql container is not running!"
    echo "Please start your MySQL container first."
    exit 1
fi

echo "📝 Creating database and fixing user authentication..."

# Create database and fix user authentication
docker exec -i sabeen-mysql mysql -u root -p <<EOF
CREATE DATABASE IF NOT EXISTS photo_app;
ALTER USER 'photo_user'@'%' IDENTIFIED WITH mysql_native_password BY 'photo_password';
GRANT ALL PRIVILEGES ON photo_app.* TO 'photo_user'@'%';
FLUSH PRIVILEGES;
SELECT User, Host, plugin FROM mysql.user WHERE User = 'photo_user';
EOF

echo "✅ Database setup complete!"
echo ""
echo "Now restart your photo app:"
echo "docker-compose restart photo-app"