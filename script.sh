# 1. Create a .gitignore file to ignore dependencies and system files
echo "node_modules/" >> .gitignore
echo "dist/" >> .gitignore
echo ".DS_Store" >> .gitignore
echo "*.zip" >> .gitignore

# 2. Remove the tracked folders/files from Git (keeps them on your computer)
git rm -r --cached node_modules
git rm --cached stackhop-ts.zip .DS_Store

# 3. Commit and push the cleanup
git add .gitignore
git commit -m "Remove node_modules and zip file, add .gitignore"
# git push origin main
