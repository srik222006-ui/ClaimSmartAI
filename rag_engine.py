import numpy as np
import google.generativeai as genai
from typing import List, Dict

# Assumes genai is already configured via gemini_integration.py (which calls load_dotenv)

class RAGEngine:
    def __init__(self):
        # Empty chunk store: list of dicts: {"text": str, "embedding": np.ndarray, "source": str}
        self.chunks: List[Dict] = []

    def ingest(self, text: str, source: str = "policy") -> None:
        """Splits text into 300-token chunks with 50-token overlap and embeds them."""
        # Simple token approximation (4 chars per token)
        chars_per_chunk = 300 * 4
        overlap_chars = 50 * 4
        
        start = 0
        while start < len(text):
            end = min(start + chars_per_chunk, len(text))
            chunk_text = text[start:end]
            
            # Embed each chunk using Gemini Embeddings API
            try:
                embedding_res = genai.embed_content(
                    model="models/text-embedding-004",
                    content=chunk_text,
                    task_type="retrieval_document"
                )
                embedding = np.array(embedding_res['embedding'])
                self.chunks.append({
                    "text": chunk_text,
                    "embedding": embedding,
                    "source": source
                })
            except Exception as e:
                print(f"[ERROR] Embedding failed: {e}")
            
            start += (chars_per_chunk - overlap_chars)

    def retrieve(self, query: str, top_k: int = 3) -> List[str]:
        """Embeds query and returns top_k most relevant chunks using cosine similarity."""
        if not self.chunks:
            return []
            
        try:
            query_embed_res = genai.embed_content(
                model="models/text-embedding-004",
                content=query,
                task_type="retrieval_query"
            )
            query_embedding = np.array(query_embed_res['embedding'])
        except Exception as e:
            print(f"[ERROR] Query embedding failed: {e}")
            return []

        # Cosine similarity calculation
        similarities = []
        for chunk in self.chunks:
            chunk_embed = chunk["embedding"]
            sim = np.dot(query_embedding, chunk_embed) / (np.linalg.norm(query_embedding) * np.linalg.norm(chunk_embed))
            similarities.append((sim, chunk["text"]))

        # Sort by similarity descending
        similarities.sort(key=lambda x: x[0], reverse=True)
        
        return [text for sim, text in similarities[:top_k]]

    def answer(self, query: str, context_chunks: List[str]) -> str:
        """Builds a grounded prompt and calls Gemini to answer."""
        from gemini_integration import get_gemini_response
        
        system_prompt = "You are an intelligent assistant. Answer the question based strictly on the provided context."
        context_str = "\\n\\n".join(context_chunks)
        
        prompt = f"Context:\\n{context_str}\\n\\nQuestion: {query}"
        
        return get_gemini_response(prompt, system=system_prompt)

    def clear(self) -> None:
        """Wipes chunks for new policy upload."""
        self.chunks = []
