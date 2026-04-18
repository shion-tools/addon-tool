let itemCount = 0;

function uid(){
  return crypto.randomUUID();
}

function addItem(){
  const id = itemCount++;

  const html = `
  <div class="card" id="item-${id}">
    <h2>Item ${id}</h2>

    <input id="name-${id}" placeholder="名前">
    <input id="id-${id}" placeholder="example:sword">

    <select id="type-${id}">
      <option value="weapon">武器</option>
      <option value="armor">防具</option>
      <option value="food">食べ物</option>
      <option value="none">無機能</option>
    </select>

    <input id="damage-${id}" placeholder="攻撃力">
    <input id="durability-${id}" placeholder="耐久">

    <select id="slot-${id}">
      <option value="head">頭</option>
      <option value="chest">胴体</option>
      <option value="legs">脚</option>
      <option value="feet">足</option>
    </select>

    <input type="file" id="tex-${id}">
    <input type="file" id="armorTex-${id}">

    <textarea id="onHit-${id}" placeholder="攻撃された時"></textarea>
    <textarea id="holding-${id}" placeholder="持っている時"></textarea>

    <div class="grid3">
      ${[...Array(9)].map((_,i)=>`<input id="r-${id}-${i}">`).join("")}
    </div>

    <input id="result-${id}" placeholder="生成数">

    <button onclick="removeItem(${id})">削除</button>
  </div>`;

  document.getElementById("items").insertAdjacentHTML("beforeend", html);
}

function removeItem(id){
  document.getElementById(`item-${id}`).remove();
}

function getLines(text){
  return text.split("\n").map(l=>l.trim()).filter(l=>l);
}

async function fileToBase64(file){
  return new Promise(res=>{
    const r = new FileReader();
    r.onload=()=>res(r.result.split(",")[1]);
    r.readAsDataURL(file);
  });
}

function buildItem(i){
  const name = document.getElementById(`name-${i}`).value;
  const id = document.getElementById(`id-${i}`).value;
  const type = document.getElementById(`type-${i}`).value;

  let item = {
    format_version:"1.20.50",
    "minecraft:item":{
      description:{identifier:id,category:"equipment"},
      components:{
        "minecraft:display_name":{value:name}
      }
    }
  };

  if(type==="weapon"){
    item["minecraft:item"].components["minecraft:damage"]=Number(document.getElementById(`damage-${i}`).value||1);
  }

  if(type==="armor"){
    item["minecraft:item"].components["minecraft:wearable"]={
      slot:"slot.armor."+document.getElementById(`slot-${i}`).value
    };
  }

  if(type==="food"){
    item["minecraft:item"].components["minecraft:food"]={
      nutrition:4,saturation_modifier:"normal"
    };
  }

  return item;
}

function createRecipe(i,id){
  const slots=[...Array(9)].map((_,x)=>document.getElementById(`r-${i}-${x}`).value.trim());
  const mats=[...new Set(slots.filter(v=>v))];
  const map={};
  mats.forEach((m,i)=>map[m]=String.fromCharCode(65+i));

  const pattern=[
    slots.slice(0,3),
    slots.slice(3,6),
    slots.slice(6,9)
  ].map(r=>r.map(v=>v?map[v]:" ").join(""));

  const key={};
  mats.forEach(m=>key[map[m]]={item:m});

  return {
    format_version:"1.20.50",
    "minecraft:recipe_shaped":{
      description:{identifier:id+"_recipe"},
      pattern, key,
      result:{item:id,count:Number(document.getElementById(`result-${i}`).value||1)}
    }
  };
}

async function generate(){
  const zip=new JSZip();
  const textureData={};

  let langJP=[],langEN=[],langKR=[];
  let iconDone=false;

  for(let i=0;i<itemCount;i++){
    const el=document.getElementById(`item-${i}`);
    if(!el)continue;

    const id=document.getElementById(`id-${i}`).value;
    if(!id.includes(":")){alert("ID形式ミス");return;}

    const item=buildItem(i);

    zip.file(`BP/items/${id}.json`,JSON.stringify(item,null,2));
    zip.file(`BP/recipes/${id}.json`,JSON.stringify(createRecipe(i,id),null,2));

    const name=document.getElementById(`name-${i}`).value;
    const key=`item.${id.replace(":",".")}.name`;

    langJP.push(`${key}=${name}`);
    langEN.push(`${key}=${name}`);
    langKR.push(`${key}=${name}`);

    const tex=document.getElementById(`tex-${i}`).files[0];
    if(tex){
      const b64=await fileToBase64(tex);
      zip.file(`RP/textures/items/${id}.png`,b64,{base64:true});
      textureData[id]={textures:`textures/items/${id}`};

      if(!iconDone){
        zip.file("RP/pack_icon.png",b64,{base64:true});
        zip.file("BP/pack_icon.png",b64,{base64:true});
        iconDone=true;
      }
    }
  }

  zip.file("RP/textures/item_texture.json",JSON.stringify({
    resource_pack_name:"addon",
    texture_name:"atlas.items",
    texture_data:textureData
  },null,2));

  zip.file("RP/texts/ja_JP.lang",langJP.join("\n"));
  zip.file("RP/texts/en_US.lang",langEN.join("\n"));
  zip.file("RP/texts/ko_KR.lang",langKR.join("\n"));

  zip.file("BP/manifest.json",JSON.stringify({
    format_version:2,
    header:{name:"Addon",uuid:uid(),version:[1,0,0]},
    modules:[{type:"data",uuid:uid(),version:[1,0,0]}]
  },null,2));

  zip.file("RP/manifest.json",JSON.stringify({
    format_version:2,
    header:{name:"AddonRP",uuid:uid(),version:[1,0,0]},
    modules:[{type:"resources",uuid:uid(),version:[1,0,0]}]
  },null,2));

  const blob=await zip.generateAsync({type:"blob"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download="addon.mcaddon";
  a.click();
}