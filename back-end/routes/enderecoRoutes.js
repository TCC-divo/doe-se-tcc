const router=require('express').Router();
const db=require('../config/database').promise();
router.use(require('../middleware/auth'));
// Os locais são sempre filtrados pelo usuário autenticado; o ID enviado na URL não escolhe o dono dos registros.
router.get('/',async(req,res)=>{try{const [rows]=await db.query('SELECT * FROM enderecos WHERE usuario_id=? ORDER BY favorito DESC,id DESC',[req.usuario.id]);res.json(rows);}catch{res.status(500).json({mensagem:'Não foi possível carregar endereços.'});}});
router.post('/',async(req,res)=>{
 const campos=['apelido','cep','rua','numero','complemento','cidade','estado','bairro'];
 const d=Object.fromEntries(campos.map(k=>[k,String(req.body[k]||'').trim()]));
 if(!d.apelido || d.apelido.length>50 || d.cidade.length<2 || d.bairro.length<2 || !/^[a-z]{2}$/i.test(d.estado) || campos.some(k=>d[k].length>150) || (d.cep && !/^\d{5}-?\d{3}$/.test(d.cep)))return res.status(400).json({mensagem:'Confira os dados do local de retirada.'});
 let c;try{c=await db.getConnection();await c.beginTransaction();
 // Bloquear a conta serializa alterações de locais para conferir o limite e ajustar o favorito na mesma transação.
 await c.query('SELECT id FROM usuarios WHERE id=? FOR UPDATE',[req.usuario.id]);
 const [[{total}]]=await c.query('SELECT COUNT(*) AS total FROM enderecos WHERE usuario_id=?',[req.usuario.id]);
 if(total>=20){await c.rollback();return res.status(400).json({mensagem:'Limite de 20 locais de retirada.'});}
 const favorito=req.body.favorito===true;
 if(favorito)await c.query('UPDATE enderecos SET favorito=0 WHERE usuario_id=?',[req.usuario.id]);
 await c.query('INSERT INTO enderecos (usuario_id,apelido,cep,rua,numero,complemento,cidade,estado,bairro,favorito) VALUES (?,?,?,?,?,?,?,?,?,?)',[req.usuario.id,...campos.map(k=>k==='estado'?d[k].toUpperCase():d[k]),favorito]);
 await c.commit();res.status(201).json({mensagem:'Local salvo.'});
 }catch{if(c)await c.rollback();res.status(500).json({mensagem:'Não foi possível salvar.'});}finally{c?.release();}
});
// Antes de trocar o favorito, confirma que o local pertence à sessão; as demais opções da conta são atualizadas juntas.
router.put('/:id/padrao', async (req, res) => {
    let conexao;
    try {
        const usuarioId = req.usuario.id;
        const localId = req.params.id;
        conexao = await db.getConnection();
        await conexao.beginTransaction();
        await conexao.query('SELECT id FROM usuarios WHERE id=? FOR UPDATE', [usuarioId]);
        const [locais] = await conexao.query(
            'SELECT id FROM enderecos WHERE id=? AND usuario_id=?',
            [localId, usuarioId]
        );
        if (!locais.length) {
            await conexao.rollback();
            return res.status(404).json({ mensagem: 'Local de retirada não encontrado.' });
        }
        if (req.body?.favorito === false) {
            await conexao.query('UPDATE enderecos SET favorito=0 WHERE id=? AND usuario_id=?', [localId, usuarioId]);
        } else {
            await conexao.query('UPDATE enderecos SET favorito=(id=?) WHERE usuario_id=?', [localId, usuarioId]);
        }
        await conexao.commit();
        res.json({ mensagem: 'Local padrão atualizado.' });
    } catch {
        if (conexao) await conexao.rollback();
        res.status(500).json({ mensagem: 'Não foi possível atualizar.' });
    } finally {
        conexao?.release();
    }
});

router.delete('/:id', async (req, res) => {
    let conexao;
    try {
        conexao = await db.getConnection();
        await conexao.beginTransaction();
        await conexao.query('SELECT id FROM usuarios WHERE id=? FOR UPDATE', [req.usuario.id]);
        await conexao.query('DELETE FROM enderecos WHERE id=? AND usuario_id=?', [req.params.id, req.usuario.id]);
        await conexao.commit();
        res.json({ mensagem: 'Local removido.' });
    } catch {
        if (conexao) await conexao.rollback();
        res.status(500).json({ mensagem: 'Não foi possível remover.' });
    } finally {
        conexao?.release();
    }
});
module.exports=router;
