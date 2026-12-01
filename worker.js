
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/admin") {
      return new Response(`<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nail Gallery Admin</title>
<style>
body{font-family:Arial;background:#fff4f8;padding:20px;max-width:500px;margin:auto}
input,textarea,button{box-sizing:border-box;width:100%;padding:14px;margin:7px 0;border:1px solid #ddd;border-radius:10px}
button{background:#222;color:white;border:0}
h1{text-align:center}
article{background:white;padding:12px;margin:10px 0;border-radius:10px}
</style>
</head>
<body>
<h1>Nail Gallery Admin</h1>
<input id="password" type="password" placeholder="Admin Password">
<input id="name" placeholder="Product Name">
<input id="price" type="number" min="0" placeholder="Price IQD">
<input id="image" placeholder="Image URL">
<input id="category" placeholder="Category">
<textarea id="description" placeholder="Description"></textarea>
<button onclick="add()">Add Product</button>
<div id="status"></div>
<div id="products"></div>
<script>
const el = id => document.getElementById(id);

async function load(){
  const res = await fetch('/api/products');
  const data = await res.json();
  el('products').replaceChildren();
  for(const p of data){
    const box = document.createElement('article');
    const title = document.createElement('p');
    title.textContent = p.name + ' - ' + p.price + ' IQD';
    const btn = document.createElement('button');
    btn.textContent = 'Delete';
    btn.onclick = () => remove(p.id);
    box.append(title,btn);
    el('products').append(box);
  }
}

async function add(){
  const res = await fetch('/api/products',{
    method:'POST',
    headers:{
      'Content-Type':'application/json',
      'Authorization':'Bearer '+el('password').value
    },
    body:JSON.stringify({
      name:el('name').value,
      price:Number(el('price').value),
      image:el('image').value,
      category:el('category').value,
      description:el('description').value
    })
  });
  el('status').textContent = res.ok ? 'Product added' : 'Error: '+res.status;
  if(res.ok) load();
}

async function remove(id){
  if(!confirm('Delete this product?')) return;
  const res = await fetch('/api/products?id='+id,{
    method:'DELETE',
    headers:{
      'Authorization':'Bearer '+el('password').value
    }
  });
  el('status').textContent = res.ok ? 'Deleted' : 'Error: '+res.status;
  if(res.ok) load();
}

load();
</script>
</body>
</html>`,{
        headers:{"Content-Type":"text/html; charset=UTF-8"}
      });
    }

    if(url.pathname === "/api/products"){
      if(!env.DB){
        return Response.json({error:"Database not connected"},{status:503});
      }

      if(request.method === "GET"){
        const {results} = await env.DB
          .prepare("SELECT * FROM products ORDER BY id DESC")
          .all();
        return Response.json(results);
      }

      if(!env.ADMIN_PASSWORD ||
        request.headers.get("Authorization") !== "Bearer "+env.ADMIN_PASSWORD){
        return Response.json({error:"Unauthorized"},{status:401});
      }

      if(request.method === "POST"){
        const p = await request.json();
        if(!p.name || !Number.isFinite(p.price) || p.price < 0){
          return Response.json({error:"Invalid product"},{status:400});
        }
        await env.DB.prepare(
          "INSERT INTO products (name,price,image,category,description) VALUES (?,?,?,?,?)"
        ).bind(
          p.name,p.price,p.image || "",p.category || "",p.description || ""
        ).run();
        return Response.json({success:true});
      }

      if(request.method === "DELETE"){
        const id = Number(url.searchParams.get("id"));
        if(!Number.isInteger(id) || id <= 0){
          return Response.json({error:"Invalid ID"},{status:400});
        }
        await env.DB.prepare(
          "DELETE FROM products WHERE id=?"
        ).bind(id).run();
        return Response.json({success:true});
      }

      return new Response("Method not allowed",{status:405});
    }

    return env.ASSETS.fetch(request);
  }
};
