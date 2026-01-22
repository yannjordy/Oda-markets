// supabase/functions/cloudinary-sign/index.ts

/// <reference types="https://deno.land/x/types/index.d.ts" />

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { HmacSha256 } from "https://deno.land/std@0.177.0/hash/sha256.ts";

// Types
interface CloudinarySignRequest {
  timestamp: number;
  folder?: string;
  public_id?: string;
  upload_preset?: string;
  eager?: string;
  transformation?: string;
}

interface CloudinarySignResponse {
  signature: string;
  timestamp: number;
  cloud_name: string;
  api_key: string;
}

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Vérifier la méthode
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }), 
        { 
          status: 405, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Récupérer les variables d'environnement
    const cloudName = Deno.env.get('CLOUDINARY_CLOUD_NAME');
    const apiKey = Deno.env.get('CLOUDINARY_API_KEY');
    const apiSecret = Deno.env.get('CLOUDINARY_API_SECRET');

    // Vérifier les variables
    if (!cloudName || !apiKey || !apiSecret) {
      console.error('Missing Cloudinary configuration');
      return new Response(
        JSON.stringify({ error: 'Server configuration error' }), 
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Parser le body
    const body: CloudinarySignRequest = await req.json();
    const { timestamp, folder, public_id, upload_preset, eager, transformation } = body;

    // Vérifier le timestamp
    if (!timestamp) {
      return new Response(
        JSON.stringify({ error: 'Timestamp is required' }), 
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Créer les paramètres à signer
    const paramsToSign: Record<string, string | number> = {
      timestamp: timestamp,
    };

    // Ajouter les paramètres optionnels
    if (folder) paramsToSign.folder = folder;
    if (public_id) paramsToSign.public_id = public_id;
    if (upload_preset) paramsToSign.upload_preset = upload_preset;
    if (eager) paramsToSign.eager = eager;
    if (transformation) paramsToSign.transformation = transformation;

    // Trier les paramètres alphabétiquement
    const sortedParams = Object.keys(paramsToSign)
      .sort()
      .map(key => `${key}=${paramsToSign[key]}`)
      .join('&');

    // Créer la signature
    const stringToSign = `${sortedParams}${apiSecret}`;
    const hmac = new HmacSha256(apiSecret);
    hmac.update(stringToSign);
    const signature = hmac.toString();

    // Préparer la réponse
    const response: CloudinarySignResponse = {
      signature,
      timestamp,
      cloud_name: cloudName,
      api_key: apiKey,
    };

    console.log('Signature generated successfully for timestamp:', timestamp);

    return new Response(
      JSON.stringify(response), 
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Error in cloudinary-sign function:', error);
    
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Internal server error' 
      }), 
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});

