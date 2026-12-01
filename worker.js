export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/admin") {
      return new Response(`<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nail Gallery Admin</title>
<style>
body{font-family:Arial;background:#fff4f8;padding:20px;max-width:500px;margin:auto}
input,textarea,button{box-sizing:border-box;width:100%;padding:14px;margin:7px 0;border:1px solid #ddd;border-radius:12px}
button{background:#222;color:white;border:0}
button:disabled{opacity:.5}
h1{text-align:center}
article{background:white;padding:12px;margin:10px 0;border-radius:12px}
#preview{width:100%;max-height:250px;object-fit:contain;border-radius:12px}
article img{width:100%;height:180px;object-fit:contain}
label{font-weight:bold}
#status{text-align:center;padding:10px}
</style>
</head>
<body>

<h1>Nail Gallery Admin</h1>

<input id="password" type="password" placeholder="Admin Password">

<input id="name" placeholder="Product Name">

<input id="price" type="number" min="0" placeholder="Price IQD">

<label>Choose Product Photo</label>
<input id="photo" type="file" accept="image/*">
<img id="preview" hidden>

<input id="category" placeholder="Category">

<textarea id="description" placeholder="Description"></textarea>

<button id="addButton" onclick="add()">Add Product</button>

<div id="status"></div>
<div id="products"></div>

<script>
const el = id => document.getElementById(id);
let imageData = '';

el('photo').onchange = async function(){
  imageData = '';
  el('preview').hidden = true;
  const file = this.files[0];
  if(!file) return;

  el('addButton').disabled = true;
  el('status').textContent = 'Preparing photo...';

  const objectURL = URL.createObjectURL(file);

  try {
    const img = new Image();
    img.src = objectURL;
    await img.decode();

    const canvas = document.createElement('canvas');
    const scale = Math.min(1,800 / Math.max(img.width,img.height));

    canvas.width = Math.max(1,Math.round(img.width * scale));
    canvas.height = Math.max(1,Math.round(img.height * scale));

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);

    imageData = canvas.toDataURL('image/jpeg',0.75);

    if(imageData.length > 500000){
      imageData = canvas.toDataURL('image/jpeg',0.45);
    }

    if(imageData.length > 500000){
      imageData = '';
      throw new Error('Photo too large');
    }

    el('preview').src = imageData;
    el('preview').hidden = false;
    el('status').textContent = 'Photo ready';

  } catch(error){
    imageData = '';
    el('status').textContent = 'Cannot open photo. Try JPG or PNG.';
  } finally {
    URL.revokeObjectURL(objectURL);
    el('addButton').disabled = false;
  }
};

async function load(){
  try {
    const res = await fetch('/api/products');
    if(!res.ok) throw new Error();
    const data = await res.json();

    el('products').replaceChildren();

    for(const p of data){
      const box = document.createElement('article');

      const img = document.createElement('img');
      img.src = p.image || '';
      img.alt = p.name;
      img.loading = 'lazy';

      const title = document.createElement('p');
      title.textContent = p.name + ' - ' + p.price + ' IQD';

      const btn = document.createElement('button');
      btn.textContent = 'Delete';
      btn.onclick = () => remove(p.id);

      box.append(img,title,btn);
      el('products').append(box);
    }
  } catch(error){
    el('status').textContent = 'Cannot load products';
  }
}

async function add(){
  if(!el('password').value ||
     !el('name').value.trim() ||
     !el('price').value ||
     !imageData){
    el('status').textContent = 'Fill password, name, price and photo';
    return;
  }

  el('addButton').disabled = true;
  el('status').textContent = 'Saving...';

  try {
    const res = await fetch('/api/products',{
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'Authorization':'Bearer '+el('password').value
      },
      body:JSON.stringify({
        name:el('name').value.trim(),
        price:Number(el('price').value),
        image:imageData,
        category:el('category').value,
        description:el('description').value
      })
    });

    el('status').textContent = res.ok
      ? 'Product added successfully!'
      : 'Error: '+res.status;

    if(res.ok){
      el('name').value = '';
      el('price').value = '';
      el('photo').value = '';
      el('description').value = '';
      el('preview').hidden = true;
      imageData = '';
      await load();
    }
  } catch(error){
    el('status').textContent = 'Connection error';
  } finally {
    el('addButton').disabled = false;
  }
}

async function remove(id){
  if(!confirm('Delete this product?')) return;

  try {
    const res = await fetch('/api/products?id='+id,{
      method:'DELETE',
      headers:{
        'Authorization':'Bearer '+el('password').value
      }
    });

    el('status').textContent = res.ok
      ? 'Deleted'
      : 'Error: '+res.status;

    if(res.ok) await load();
  } catch(error){
    el('status').textContent = 'Connection error';
  }
}

load();
</script>
</body>
</html>`,{
        headers:{
          "Content-Type":"text/html; charset=UTF-8",
          "Cache-Control":"no-store"
        }
      });
    }

    if(url.pathname === "/api/products"){

      if(!env.DB){
        return Response.json(
          {error:"Database not connected"},
          {status:503}
        );
      }

      if(request.method === "GET"){
        const {results} = await env.DB
          .prepare("SELECT * FROM products ORDER BY id DESC")
          .all();

        return Response.json(results,{
          headers:{"Cache-Control":"no-store"}
        });
      }

      if(!env.ADMIN_PASSWORD ||
        request.headers.get("Authorization") !== "Bearer "+env.ADMIN_PASSWORD){
        return Response.json(
          {error:"Unauthorized"},
          {status:401}
        );
      }

      if(request.method === "POST"){
        let p;

        try {
          p = await request.json();
        } catch {
          return Response.json(
            {error:"Invalid JSON"},
            {status:400}
          );
        }

        if(!p ||
           typeof p.name !== "string" ||
           !p.name.trim() ||
           !Number.isFinite(p.price) ||
           p.price < 0 ||
           typeof p.image !== "string" ||
           p.image.length > 500000 ||
           !/^data:image[/]jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.image)){
          return Response.json(
            {error:"Invalid product"},
            {status:400}
          );
        }

        await env.DB.prepare(
          "INSERT INTO products (name,price,image,category,description) VALUES (?,?,?,?,?)"
        ).bind(
          p.name.trim(),
          p.price,
          p.image,
          String(p.category || ""),
          String(p.description || "")
        ).run();

        return Response.json({success:true});
      }

      if(request.method === "DELETE"){
        const id = Number(url.searchParams.get("id"));

        if(!Number.isInteger(id) || id <= 0){
          return Response.json(
            {error:"Invalid ID"},
            {status:400}
          );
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
