"""
MSRIT Library RAG Chatbot - FastAPI Backend
Complete backend server for the chatbot widget
"""

import os
import json
import uuid
from datetime import datetime
from typing import List, Dict, Optional
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from langchain.document_loaders import PyPDFLoader
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_google_genai import GoogleGenerativeAIEmbeddings, ChatGoogleGenerativeAI
from langchain_community.vectorstores import Chroma
from langchain_core.prompts import PromptTemplate
from langchain_core.runnables import RunnablePassthrough
from langchain.schema import StrOutputParser

# =============================================================================
# CONFIGURATION
# =============================================================================

# Load environment variables
load_dotenv()
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
if not GOOGLE_API_KEY:
    raise EnvironmentError("❌ Missing GOOGLE_API_KEY in .env file")

# FastAPI app setup
app = FastAPI(
    title="MSRIT Library AI Chatbot API",
    description="Backend API for MSRIT Library RAG Chatbot Widget",
    version="1.0.0"
)

# CORS middleware - allows frontend to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, replace with your domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =============================================================================
# DATA MODELS
# =============================================================================

class ChatMessage(BaseModel):
    content: str
    sender: str  # 'user' or 'bot'
    timestamp: str

class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None
    conversation_history: Optional[List[ChatMessage]] = []

class ChatResponse(BaseModel):
    response: str
    session_id: str
    message_count: int
    timestamp: str

class SessionInfo(BaseModel):
    session_id: str
    message_count: int
    created_at: str
    last_activity: str
    conversation_history: List[ChatMessage]

# =============================================================================
# RAG SYSTEM CLASS
# =============================================================================

class MSRITLibraryRAG:
    def __init__(self):
        self.setup_complete = False
        self.retriever = None
        self.chain = None
        self.setup_rag_system()
    
    def setup_rag_system(self):
        """Initialize the RAG system with PDF documents"""
        try:
            print("🚀 Setting up RAG system...")
            
            # Define PDF paths
            pdf_paths = [
                "data/MSRIT Library Comprehensive Knowledge Base.pdf",
                "data/MSRIT Library Comprehensive Knowledge Base for RAG Chatbot.pdf"
            ]
            
            # Load documents
            all_docs = []
            for path in pdf_paths:
                if os.path.exists(path):
                    loader = PyPDFLoader(path)
                    docs = loader.load()
                    # Clean up text
                    for doc in docs:
                        doc.page_content = doc.page_content.replace("\n", " ").strip()
                    all_docs.extend(docs)
                    print(f"✅ Loaded {len(docs)} pages from {path}")
                else:
                    print(f"⚠️ Warning: {path} not found")
            
            if not all_docs:
                print("⚠️ No PDF documents found. Using fallback responses only.")
                return
            
            # Split documents into chunks
            text_splitter = RecursiveCharacterTextSplitter(
                chunk_size=1000, 
                chunk_overlap=200
            )
            chunks = text_splitter.split_documents(all_docs)
            print(f"📄 Created {len(chunks)} text chunks")
            
            # Create embeddings
            embeddings = GoogleGenerativeAIEmbeddings(model="models/text-embedding-004")
            
            # Create vector database
            vector_db = Chroma.from_documents(
                documents=chunks,
                embedding=embeddings,
                persist_directory="database/chroma_db"
            )
            vector_db.persist()
            print("💾 Vector database created and persisted")
            
            # Setup retriever
            self.retriever = vector_db.as_retriever(
                search_kwargs={"k": 4}
            )
            
            # Create prompt template
            prompt_template = """
            You are ADA, the friendly AI assistant for MSRIT Library. Use the context below to answer questions about library services, resources, and policies.

            **Your Personality:**
            - Helpful, professional, and approachable
            - Use emojis appropriately to make responses engaging
            - Provide clear, actionable information
            - If you're unsure, guide users to contact library staff

            **Context from Library Documents:**
            {context}

            **User Question:** {query}

            **Instructions:**
            1. Answer based on the provided context
            2. Be specific about library hours, services, and contact information
            3. For placement/career questions, mention relevant resources
            4. If information isn't in context, provide general guidance and suggest contacting the library
            5. Keep responses conversational but informative
            6. Format with line breaks and emphasis for readability

            **Your Response:**
            """
            
            prompt = PromptTemplate.from_template(prompt_template)
            
            # Setup language model
            llm = ChatGoogleGenerativeAI(
                model="gemini-1.5-flash",
                temperature=0.7
            )
            
            # Create the RAG chain
            self.chain = (
                {
                    "context": self.retriever.with_config(run_name="retrieve_docs"),
                    "query": RunnablePassthrough()
                }
                | prompt
                | llm
                | StrOutputParser()
            )
            
            self.setup_complete = True
            print("🤖 RAG system initialized successfully!")
            
        except Exception as e:
            print(f"❌ Error setting up RAG system: {e}")
            self.setup_complete = False
    
    def get_response(self, query: str, conversation_history: List[ChatMessage] = None) -> str:
        """Get response from RAG system or fallback"""
        if not self.setup_complete or not self.chain:
            return self.get_fallback_response(query)
        
        try:
            # Add conversation context if available
            if conversation_history and len(conversation_history) > 1:
                recent_messages = conversation_history[-4:]  # Last 4 messages for context
                context_text = "\n".join([
                    f"{msg.sender}: {msg.content}" 
                    for msg in recent_messages
                ])
                enhanced_query = f"Previous conversation:\n{context_text}\n\nCurrent question: {query}"
            else:
                enhanced_query = query
            
            # Get response from RAG chain
            response = self.chain.invoke(enhanced_query)
            return response.strip()
            
        except Exception as e:
            print(f"❌ RAG chain error: {e}")
            return self.get_fallback_response(query)
    
    def get_fallback_response(self, query: str) -> str:
        """Provide fallback responses when RAG system is unavailable"""
        query_lower = query.lower()
        
        # Library hours
        if any(word in query_lower for word in ['hours', 'time', 'open', 'close', 'timing']):
            return """📅 **MSRIT Library Hours:**

**Weekdays:** 8:00 AM - 8:00 PM
**Weekends:** 9:00 AM - 5:00 PM
**Digital Resources:** Available 24/7 with VPN access

📞 **Contact:** library@msrit.edu | 080-2360-4979"""
        
        # Digital resources and e-books
        elif any(word in query_lower for word in ['ebook', 'digital', 'online', 'database', 'access', 'vpn']):
            return """📚 **Digital Resources Access:**

• **200,000+ E-books** available through institutional access
• **Research Databases:** SCOPUS, IEEE, SpringerLink, and more
• **VPN Setup:** Required for off-campus access
• **Login:** Use your college credentials

🔗 Visit the library website for VPN setup guide
📧 **Need help?** Email: library@msrit.edu"""
        
        # Placement and career support
        elif any(word in query_lower for word in ['placement', 'career', 'job', 'interview', 'resume', 'training']):
            return """💼 **Placement & Career Support:**

• **Training Programs:** Aptitude, technical, and soft skills development
• **Interview Preparation:** Mock interviews and feedback sessions
• **Resume Building:** Professional guidance and templates
• **Company Resources:** Previous placement papers and materials
• **Industry Connections:** Guest lectures and networking events

📞 **Placement Cell Contact:**
Dr. Savitha Rani M: placement@msrit.edu | 080-2360-4979"""
        
        # Research support
        elif any(word in query_lower for word in ['research', 'citation', 'thesis', 'paper', 'academic', 'journal']):
            return """🔍 **Research Support Services:**

• **Citation Help:** APA, MLA, IEEE, and other formats
• **Database Access:** Academic journals and research papers
• **Research Guidance:** Librarian consultation available
• **Thesis Support:** Formatting and submission guidelines
• **Literature Review:** Search strategies and tips

📧 **Schedule consultation:** library@msrit.edu"""
        
        # Contact information
        elif any(word in query_lower for word in ['contact', 'phone', 'email', 'help', 'address', 'location']):
            return """📞 **MSRIT Library Contact Information:**

**Library Main Desk:**
📧 Email: library@msrit.edu
📞 Phone: 080-2360-4979

**Placement Cell:**
📧 Email: placement@msrit.edu
👤 Dr. Savitha Rani M: 080-2360-4979

**Location:** Main Campus, Ground Floor
**In-Person Help:** Available during library hours"""
        
        # Greetings and welcome
        elif any(word in query_lower for word in ['hello', 'hi', 'hey', 'good', 'welcome']):
            return """👋 **Hello! Welcome to MSRIT Library!**

I'm ADA, your AI assistant. I can help you with:
📚 Library resources and e-book access
🕒 Hours and location information  
💼 Placement preparation resources
🔍 Research and citation support

What would you like to know about today?"""
        
        # Thanks and goodbye
        elif any(word in query_lower for word in ['thank', 'thanks', 'bye', 'goodbye']):
            return """😊 **You're welcome!** 

Feel free to ask me anything else about library services. 
Have a great day, and happy learning! 📚✨

**Quick Contact:** library@msrit.edu | 080-2360-4979"""
        
        # Default comprehensive response
        else:
            return """🤖 **I'm here to help with MSRIT Library services!**

I can assist with:
📚 **Library Resources:** E-books, databases, digital access
🕒 **Hours & Location:** Timings and facility information
💼 **Placement Support:** Training programs and career resources  
🔍 **Research Help:** Citations, academic papers, guidance

**For specific queries, contact:**
📧 library@msrit.edu | 📞 080-2360-4979

What would you like to know more about?"""

# =============================================================================
# SESSION MANAGEMENT
# =============================================================================

# In-memory session storage (use Redis/database in production)
sessions: Dict[str, SessionInfo] = {}

def create_session(session_id: str = None) -> str:
    """Create a new chat session"""
    if not session_id:
        session_id = f"chat_{int(datetime.now().timestamp())}_{str(uuid.uuid4())[:8]}"
    
    sessions[session_id] = SessionInfo(
        session_id=session_id,
        message_count=0,
        created_at=datetime.now().isoformat(),
        last_activity=datetime.now().isoformat(),
        conversation_history=[]
    )
    
    return session_id

def get_session(session_id: str) -> Optional[SessionInfo]:
    """Get session information"""
    return sessions.get(session_id)

def update_session(session_id: str, user_message: str, bot_response: str):
    """Update session with new messages"""
    if session_id not in sessions:
        create_session(session_id)
    
    session = sessions[session_id]
    timestamp = datetime.now().isoformat()
    
    # Add messages to history
    session.conversation_history.extend([
        ChatMessage(
            content=user_message,
            sender="user",
            timestamp=timestamp
        ),
        ChatMessage(
            content=bot_response,
            sender="bot",
            timestamp=timestamp
        )
    ])
    
    # Update session metadata
    session.message_count = len(session.conversation_history)
    session.last_activity = timestamp
    
    # Limit conversation history (keep last 50 messages)
    if len(session.conversation_history) > 50:
        session.conversation_history = session.conversation_history[-50:]

def clear_session(session_id: str):
    """Clear session conversation history"""
    if session_id in sessions:
        session = sessions[session_id]
        session.conversation_history = []
        session.message_count = 0
        session.last_activity = datetime.now().isoformat()

# =============================================================================
# INITIALIZE RAG SYSTEM
# =============================================================================

print("🚀 Initializing MSRIT Library RAG System...")
rag_system = MSRITLibraryRAG()

# =============================================================================
# API ENDPOINTS
# =============================================================================

@app.get("/")
async def health_check():
    """Health check endpoint"""
    return {
        "message": "MSRIT Library AI Chatbot API",
        "status": "running",
        "rag_system": "active" if rag_system.setup_complete else "fallback",
        "timestamp": datetime.now().isoformat(),
        "version": "1.0.0"
    }

@app.post("/chat", response_model=ChatResponse)
async def chat_endpoint(request: ChatRequest):
    """Main chat endpoint - handles user messages"""
    try:
        # Get or create session
        session_id = request.session_id or create_session()
        
        if session_id not in sessions:
            create_session(session_id)
        
        session = sessions[session_id]
        
        # Get response from RAG system
        response = rag_system.get_response(
            request.message, 
            session.conversation_history
        )
        
        # Update session with new messages
        update_session(session_id, request.message, response)
        
        return ChatResponse(
            response=response,
            session_id=session_id,
            message_count=sessions[session_id].message_count,
            timestamp=datetime.now().isoformat()
        )
        
    except Exception as e:
        print(f"❌ Chat endpoint error: {e}")
        raise HTTPException(
            status_code=500, 
            detail=f"Chat processing failed: {str(e)}"
        )

@app.get("/session/{session_id}", response_model=SessionInfo)
async def get_session_info(session_id: str):
    """Get session information"""
    session = get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session

@app.delete("/session/{session_id}")
async def clear_session_endpoint(session_id: str):
    """Clear session conversation history"""
    if session_id not in sessions:
        raise HTTPException(status_code=404, detail="Session not found")
    
    clear_session(session_id)
    return {
        "message": "Session cleared successfully", 
        "session_id": session_id,
        "timestamp": datetime.now().isoformat()
    }

@app.get("/sessions")
async def list_sessions():
    """List all active sessions (for debugging)"""
    return {
        "total_sessions": len(sessions),
        "sessions": [
            {
                "session_id": sid,
                "message_count": session.message_count,
                "last_activity": session.last_activity,
                "created_at": session.created_at
            }
            for sid, session in sessions.items()
        ],
        "timestamp": datetime.now().isoformat()
    }

# =============================================================================
# STARTUP AND SHUTDOWN EVENTS
# =============================================================================

@app.on_event("startup")
async def startup_event():
    """Initialize system on startup"""
    print("\n" + "="*60)
    print("🚀 MSRIT Library Chatbot API Starting Up...")
    print("="*60)
    print(f"📊 RAG System Status: {'✅ Active' if rag_system.setup_complete else '⚠️ Fallback Mode'}")
    print("🌐 CORS enabled for all origins")
    print("💾 Using in-memory session storage")
    print("🔗 API Documentation: http://localhost:8000/docs")
    print("📖 Interactive docs: http://localhost:8000/redoc")
    print("💬 Chat endpoint: http://localhost:8000/chat")
    print("="*60 + "\n")

@app.on_event("shutdown")
async def shutdown_event():
    """Cleanup on shutdown"""
    print("👋 MSRIT Library Chatbot API shutting down...")
    sessions.clear()

# =============================================================================
# MAIN EXECUTION
# =============================================================================

if __name__ == "__main__":
    import uvicorn
    
    print("🚀 Starting MSRIT Library Chatbot API Server...")
    print("📖 Documentation: http://localhost:8000/docs")
    print("🤖 API Base URL: http://localhost:8000")
    print("💬 Chat Endpoint: http://localhost:8000/chat")
    print("🛑 Press Ctrl+C to stop\n")
    
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )