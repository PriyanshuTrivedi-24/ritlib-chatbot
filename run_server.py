#!/usr/bin/env python3
"""
MSRIT Library Chatbot - Quick Server Launcher
Easy setup and launch script for the chatbot system
"""

import os
import sys
import subprocess
from pathlib import Path

def print_banner():
    """Print startup banner"""
    print("=" * 60)
    print("🤖 MSRIT Library AI Chatbot - Server Launcher")
    print("=" * 60)

def check_python_version():
    """Check if Python version is compatible"""
    if sys.version_info < (3, 8):
        print("❌ Python 3.8 or higher required")
        print(f"   Current version: {sys.version}")
        return False
    print(f"✅ Python version: {sys.version.split()[0]}")
    return True

def check_required_files():
    """Check if all required files exist"""
    required_files = [
        'main.py',
        'requirements.txt',
        '.env'
    ]
    
    missing_files = []
    for file in required_files:
        if not os.path.exists(file):
            missing_files.append(file)
        else:
            print(f"✅ Found: {file}")
    
    if missing_files:
        print("❌ Missing required files:")
        for file in missing_files:
            print(f"   - {file}")
        return False
    
    return True

def check_env_file():
    """Check if .env file has the required API key"""
    try:
        with open('.env', 'r') as f:
            content = f.read()
            if 'your_google_ai_api_key_here' in content:
                print("⚠️  Warning: Please update .env file with your actual Google AI API key")
                print("   Get your API key from: https://makersuite.google.com/app/apikey")
                return False
            elif 'GOOGLE_API_KEY=' in content:
                print("✅ Google AI API key configured")
                return True
            else:
                print("❌ GOOGLE_API_KEY not found in .env file")
                return False
    except Exception as e:
        print(f"❌ Error reading .env file: {e}")
        return False

def create_data_directory():
    """Create data directory if it doesn't exist"""
    data_dir = Path('data')
    if not data_dir.exists():
        data_dir.mkdir()
        print("📁 Created 'data' directory")
        print("   Please place your PDF files in the 'data' directory:")
        print("   - MSRIT Library Comprehensive Knowledge Base.pdf")
        print("   - MSRIT Library Comprehensive Knowledge Base for RAG Chatbot.pdf")
        return False
    else:
        print("✅ Data directory exists")
        
        # Check for PDF files
        pdf_files = list(data_dir.glob("*.pdf"))
        if pdf_files:
            print(f"✅ Found {len(pdf_files)} PDF file(s) in data directory")
            for pdf in pdf_files:
                print(f"   - {pdf.name}")
        else:
            print("⚠️  No PDF files found in data directory")
            print("   Add your knowledge base PDFs to the 'data' folder")
        
        return True

def install_dependencies():
    """Install required Python packages"""
    print("\n📦 Installing dependencies...")
    try:
        subprocess.check_call([
            sys.executable, '-m', 'pip', 'install', '-r', 'requirements.txt'
        ], stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
        print("✅ Dependencies installed successfully")
        return True
    except subprocess.CalledProcessError as e:
        print(f"❌ Failed to install dependencies: {e}")
        print("   Try running manually: pip install -r requirements.txt")
        return False

def check_port_availability():
    """Check if port 8000 is available"""
    import socket
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    result = sock.connect_ex(('127.0.0.1', 8000))
    sock.close()
    
    if result == 0:
        print("⚠️  Port 8000 is already in use")
        print("   Another application might be running on port 8000")
        return False
    else:
        print("✅ Port 8000 is available")
        return True

def start_server():
    """Start the FastAPI server"""
    print("\n🚀 Starting MSRIT Library Chatbot Server...")
    print("-" * 60)
    print("📖 API Documentation: http://localhost:8000/docs")
    print("💬 Test the chatbot: Open example.html in browser")
    print("🔗 Health check: http://localhost:8000")
    print("🛑 Press Ctrl+C to stop the server")
    print("-" * 60)
    
    try:
        # Start the server
        subprocess.run([sys.executable, 'main.py'])
    except KeyboardInterrupt:
        print("\n👋 Server stopped by user")
    except FileNotFoundError:
        print("❌ Error: main.py not found")
    except Exception as e:
        print(f"❌ Error starting server: {e}")

def create_example_html():
    """Create a simple example HTML file for testing"""
    example_content = '''<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>MSRIT Library - Chatbot Test</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; background: #f5f5f5; }
        .container { max-width: 800px; margin: 0 auto; background: white; padding: 40px; border-radius: 10px; }
        h1 { color: #1f4e79; text-align: center; }
        .notice { background: #e3f2fd; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .btn { background: #1f4e79; color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer; margin: 5px; }
    </style>
</head>
<body>
    <div class="container">
        <h1>🤖 MSRIT Library Chatbot Test</h1>
        <div class="notice">
            <h3>✅ Chatbot Integration Test</h3>
            <p>Look for the blue chat icon in the bottom-right corner!</p>
        </div>
        
        <h2>Test Controls:</h2>
        <button class="btn" onclick="MSRITChatbot.open()">Open Chat</button>
        <button class="btn" onclick="MSRITChatbot.close()">Close Chat</button>
        <button class="btn" onclick="MSRITChatbot.send('What are library hours?')">Test Message</button>
        
        <h2>Available Commands:</h2>
        <ul>
            <li>What are the library hours?</li>
            <li>How do I access e-books?</li>
            <li>Placement resources available?</li>
            <li>Research support help?</li>
        </ul>
    </div>

    <!-- Include the chatbot -->
    <script src="chatbot.js"></script>
</body>
</html>'''
    
    if not os.path.exists('example.html'):
        with open('example.html', 'w') as f:
            f.write(example_content)
        print("✅ Created example.html for testing")
    else:
        print("✅ example.html already exists")

def main():
    """Main function to run the setup and server"""
    print_banner()
    
    # Check Python version
    if not check_python_version():
        return
    
    print("\n📋 Checking setup...")
    
    # Check required files
    if not check_required_files():
        print("\n💡 Setup Instructions:")
        print("1. Make sure all required files are present")
        print("2. Copy the code from the provided artifacts")
        print("3. Run this script again")
        return
    
    # Check environment configuration
    if not check_env_file():
        print("\n💡 Please update your .env file with a valid Google AI API key")
        print("   1. Visit: https://makersuite.google.com/app/apikey")
        print("   2. Create a new API key")
        print("   3. Replace 'your_google_ai_api_key_here' in .env file")
        return
    
    # Create data directory and check for PDFs
    data_ok = create_data_directory()
    
    # Check port availability
    if not check_port_availability():
        response = input("Continue anyway? (y/N): ").lower().strip()
        if response != 'y':
            return
    
    # Ask about dependency installation
    print("\n📦 Dependency Management:")
    install_deps = input("Install/update dependencies? (Y/n): ").lower().strip()
    if install_deps != 'n':
        if not install_dependencies():
            print("⚠️  Dependency installation failed, but continuing...")
    
    # Create example file
    create_example_html()
    
    # Final checks
    print("\n✅ Setup Complete!")
    if not data_ok:
        print("⚠️  Remember to add your PDF files to the 'data' directory")
    
    print("\n🔗 After starting the server:")
    print("   • API docs: http://localhost:8000/docs")
    print("   • Test page: Open example.html in your browser")
    print("   • Integration: Add <script src='chatbot.js'></script> to your website")
    
    # Start server
    input("\nPress Enter to start the server...")
    start_server()

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n👋 Setup cancelled by user")
    except Exception as e:
        print(f"\n❌ Unexpected error: {e}")
        print("Please check your setup and try again")