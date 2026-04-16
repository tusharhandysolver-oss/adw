import appPromise from '../index.ts';

/**
 * Vercel Serverless Function entry point.
 * This wrapper ensures the Express app is fully initialized 
 * before handling the incoming request.
 */
export default async (req: any, res: any) => {
  // Log request to Vercel Runtime Logs for debugging
  console.log(`📡 [${req.method}] ${req.url}`);

  try {
    const app = await appPromise;
    
    // Ensure Supabase environment variables are present
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      console.error("🔥 ERROR: Missing Supabase credentials in Vercel environment.");
    }

    // Handle the request using the Express instance
    return app(req, res);
  } catch (err) {
    console.error("🔥 CRITICAL: Serverless Function failed to initialize:", err);
    return res.status(500).json({ 
      error: "Internal Server Error", 
      details: "The server failed to initialize correctly." 
    });
  }
};