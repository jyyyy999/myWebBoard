const express = require('express');

const router = express.Router();

router.route('/write')
.get((req,res)=>{
    res.render('write');
})
.post(async(req,res) =>{
    
});

module.exports = router;