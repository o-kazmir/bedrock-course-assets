// Перевіряє, що SDK знаходить AWS credentials, ще до запуску застосунку.
// Використовує той самий ланцюжок пошуку credentials, що й застосунок.
import { GetCallerIdentityCommand, STSClient } from '@aws-sdk/client-sts';

const region = process.env.AWS_REGION;
if (!region) fail('У .env не вказано AWS_REGION');

try {
  const sts = new STSClient({ region });
  const identity = await sts.send(new GetCallerIdentityCommand({}));
  console.log(`AWS: ${identity.Arn} (регіон ${region})`);
} catch (error) {
  fail(
    `SDK не знайшов робочих AWS credentials: ${error.message}\n` +
      'Налаштуйте їх командою `aws configure` (урок 3) або вкажіть AWS_PROFILE у .env',
  );
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
