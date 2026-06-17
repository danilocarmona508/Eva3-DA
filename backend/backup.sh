#!/bin/bash

# Credenciales y rutas
DB_HOST="cruz-azul-db.co5lb6yewer5.us-east-1.rds.amazonaws.com"
DB_USER="postgres"
DB_NAME="postgres" # Nombre por defecto si no creaste otra BD
DB_PASSWORD="TU_CONTRASEÑA_RDS" # ¡Reemplaza esto con tu clave real!
BUCKET_NAME="cruz-azul-backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="/tmp"
FILE_NAME="cruzazul_backup_$TIMESTAMP.sql"

echo "Iniciando volcado de BD..."
# Generar el archivo .sql
PGPASSWORD=$DB_PASSWORD pg_dump -h $DB_HOST -U $DB_USER -d $DB_NAME -F c -b -v -f $BACKUP_DIR/$FILE_NAME

echo "Subiendo a S3 con ACL privada..."
# Subir al bucket y aplicar privacidad al archivo
aws s3 cp $BACKUP_DIR/$FILE_NAME s3://$BUCKET_NAME/$FILE_NAME --acl private

# Borrar archivo local
rm $BACKUP_DIR/$FILE_NAME
echo "Backup completado"
