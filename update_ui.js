const fs = require('fs');

function cleanColors(filePath) {
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Replace indigo, emerald, sky, rose colors with slate or monochrome equivalents
    content = content.replace(/indigo-50/g, 'slate-50');
    content = content.replace(/indigo-100/g, 'slate-200');
    content = content.replace(/indigo-200/g, 'slate-300');
    content = content.replace(/indigo-300/g, 'slate-400');
    content = content.replace(/indigo-400/g, 'slate-500');
    content = content.replace(/indigo-500/g, 'slate-600');
    content = content.replace(/indigo-600/g, 'slate-900');
    content = content.replace(/indigo-700/g, 'black');
    content = content.replace(/indigo-800/g, 'black');
    content = content.replace(/indigo-900/g, 'black');

    content = content.replace(/emerald-50/g, 'slate-50');
    content = content.replace(/emerald-100/g, 'slate-100');
    content = content.replace(/emerald-200/g, 'slate-200');
    content = content.replace(/emerald-500/g, 'slate-600');
    content = content.replace(/emerald-600/g, 'slate-900');
    content = content.replace(/emerald-700/g, 'black');
    content = content.replace(/emerald-800/g, 'black');
    
    content = content.replace(/sky-100/g, 'slate-100');
    content = content.replace(/sky-700/g, 'slate-700');
    
    // TestBuilder specific: make it fixed and fullscreen
    if (filePath.includes('TestBuilder.jsx')) {
        content = content.replace(
            '<div className="flex bg-white rounded-2xl border border-slate-200 shadow-sm min-h-[700px] h-[calc(100vh-140px)] overflow-hidden">',
            '<div className="fixed inset-0 z-50 flex bg-white overflow-hidden">'
        );
        content = content.replace(
            '<div className="w-72 bg-[#FAFAFA] border-r border-slate-200/80 shrink-0 flex flex-col z-10 hidden md:flex">',
            '<div className="w-80 bg-white border-r border-slate-200 shrink-0 flex flex-col z-10 hidden md:flex pt-6">'
        );
    }
    
    // UserDashboard specific: remove gradient
    if (filePath.includes('UserDashboard.jsx')) {
        content = content.replace(
            /bg-gradient-to-br from-slate-50 via-slate-100 to-indigo-50\/30/g,
            'bg-slate-50'
        );
    }

    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated ${filePath}`);
}

cleanColors('frontend/src/components/TestBuilder.jsx');
cleanColors('frontend/src/components/TestManagement.jsx');
cleanColors('frontend/src/pages/UserDashboard.jsx');
